#include "../LightTown/TownTransition.as"
#include "../LightTown/TownState.as"
#include "../LightTown/TownSettings.as"
#include "../LightTown/ExpeditionHarvest.as"
#include "ActionGimmicks.as"
#include "ActionHUD.as"
#include "ActionStages.as"

// 手作りのアクションステージ。どのステージを作るかは、街の保存データの selectedActionStage
// （ステージ選択画面で決める）で切り替える。ステージの一覧と解放条件は ActionStages.json。
// ステージ内の街灯を規定数灯すと帰還の門が開き、くぐると街へ戻る。初回クリアで街の開拓地が広がる。
//
//   tutorial  : はじまりの小道（ゲーム開始時に最初に遊ぶ。会話ボックスで操作とギミックを順番に紹介）
//   warehouse : からくり倉庫（箱・スイッチ・奥から出る足場・滑車のリフト）
//   battery   : 砲台の尾根（大砲・しゃがみ・ダッシュ・浮遊する敵・動く床）
//   mine      : 影の坑道（暗闇・ランタン・影ぼうし・見えないトゲ・時間制限の扉）
//
// tutorial の区間（左から）:
//   1. 移動・ジャンプ / 能力のお試し（超ジャンプ・空中ジャンプ） / 街灯1
//   2. ダッシュで越える穴
//   3. しゃがんでくぐる隙間 / 大砲（弾はしゃがむとかわせる）
//   4. トゲ / 資材 / 通常の敵
//   5. 箱と「踏んでいる間だけ」のスイッチ → 奥から足場がせり出す / 街灯2
//   6. 滑車のリフト（箱を片側に載せて反対側を持ち上げる）
//   7. 浮遊する敵を踏み台にして高所へ
//   8. 攻撃スイッチ（固定）→ 親子でつないだ動く床
//   9. 暗い場所（ランタン・見えないトゲ・影ぼうし・時間制限スイッチの扉） / 街灯3
//  10. 帰還の門
class ActionStageController : ScriptComponentBehavior {
    [SerializeField, Tooltip("クリアに必要な街灯の数")]
    int requiredLamps = 3;
    [SerializeField, Tooltip("クリア後に移動するシーン")]
    string returnScene = "CityScene";
    [Header("暗い場所の見え方")]
    [SerializeField, Tooltip("闇の濃さ（負のライト1つあたりの強さ）。大きいほど暗い")]
    float darknessStrength = 1.0f;
    [SerializeField, Tooltip("闇のライトを並べる間隔。小さいほどむらが減るがライトが増える")]
    float darknessSpacing = 3.0f;
    [SerializeField, Tooltip("ランタンの光の強さ")]
    float lanternIntensity = 4.0f;

    ActionStageCatalog@ catalog = ActionStageCatalog();
    Json@ stage;
    string stageId = "tutorial";
    Vector3 spawn = Vector3(2.5f, 1.05f, 0);
    bool hasDarkness = false;
    // 暗い場所の輪郭線を引くため、作った地面の範囲を覚えておく（x0, x1, 上面, 下面）
    array<Vector4>@ groundRects = array<Vector4>();

    TownTransition@ transition = TownTransition();
    TownState@ state = TownState();
    ActionHUD@ hud = ActionHUD();
    ActionContext@ ctx = ActionContext();
    Object@ player;

    array<ActionSwitch@>@ switches = array<ActionSwitch@>();
    array<ActionBox@>@ boxes = array<ActionBox@>();
    array<ActionSpikes@>@ spikes = array<ActionSpikes@>();
    array<ActionCannon@>@ cannons = array<ActionCannon@>();
    array<ActionFloater@>@ floaters = array<ActionFloater@>();
    array<ActionPopWall@>@ walls = array<ActionPopWall@>();
    array<ActionMover@>@ movers = array<ActionMover@>();
    array<ActionStreetlight@>@ lamps = array<ActionStreetlight@>();
    array<ActionResourceSpot@>@ resources = array<ActionResourceSpot@>();
    ActionLantern@ lantern;
    Object@ lanternZone;
    Object@ trialOrb; bool trialTaken = false;
    array<Object@>@ darkEdges = array<Object@>();
    float darkLeft = 182, darkRight = 214, darkBottom = 11, darkTop = 21;
    float groundDepth = 8;   // 地面の奥行き（Stage1と同じ）
    array<Light@>@ darkLights = array<Light@>();
    Light@ playerGlow; Object@ playerGlowObject;   // 暗い場所で自分の位置だけ薄く分かるようにする弱い光
    array<Vector3>@ darkPositions = array<Vector3>();

    array<float>@ tutorialFrom = array<float>(); array<float>@ tutorialTo = array<float>(); array<string>@ tutorialText = array<string>();
    Vector3 goalPosition = Vector3(220, 12.3f, 0);
    array<Object@>@ goalBars = array<Object@>();
    bool ready = false, leaving = false, cleared = false;
    int litCount = 0;

    void Start() {
        Scene@ scene = GetScene();
        transition.Initialize(scene);
        if (!state.Initialize(scene)) { LogError("LightTownRules.jsonを読み込めません。"); return; }
        TownApplySettings(scene);
        @player = scene.GetObject("Player");
        if (player is null) { LogError("Playerがありません。"); return; }
        @ctx.scene = scene; @ctx.player = player; player.GetComponent(@ctx.playerScript);
        scene.SetVariable("Player.Carrying", false);
        scene.SetVariable("Stage.AbilityTrial", false);

        if (catalog.Load()) {
            int index = catalog.Index(state.data.GetString("selectedActionStage", "tutorial"));
            if (index < 0) index = 0;
            @stage = catalog.At(index);
            stageId = stage.GetString("id");
            requiredLamps = int(stage.GetInt("requiredLamps", requiredLamps));
        }
        Build();

        player.GetTransform().SetTranslate(spawn);
        Object@ camera = scene.GetObject("TownCamera");
        CameraController@ follow;
        if (camera !is null && camera.GetComponent(@follow)) camera.GetTransform().SetTranslate(spawn + follow.GetPositionOffset());
        Object@ cameraTarget = scene.GetObject("CameraTarget");
        if (cameraTarget !is null) cameraTarget.GetTransform().SetTranslate(spawn);
        scene.SetVariable("CheckpointPosition", spawn);
        scene.SetVariable("CheckpointPriority", -1);

        hud.Initialize(scene);
        hud.SetLamps(0, requiredLamps);
        if (stage !is null) ctx.Notify(catalog.Name(stage), 3);
        ready = true;
    }

    // ---------------------------------------------------------------- ステージ構築
    Object@ Ground(float x0, float x1, float top, float bottom = -4, const Vector4 &in color = Vector4(.78f, .76f, .72f, 1)) {
        // 奥行きはStage1の地面と同じ8（奥に置く街灯などが浮かないように）
        groundRects.insertLast(Vector4(x0, x1, top, bottom));
        return ActionBlock(GetScene(), "ActionGround", Vector3((x0 + x1) * .5f, (top + bottom) * .5f, 0), Vector3(x1 - x0, top - bottom, groundDepth), color);
    }
    void Tutorial(float from, float to, const string &in jp, const string &in en) {
        tutorialFrom.insertLast(from); tutorialTo.insertLast(to); tutorialText.insertLast(TownTr(jp, en));
    }
    void Build() {
        Scene@ scene = GetScene();
        // 背景の壁と遠景
        TownMesh(scene, "ActionBackdrop", "PrimitiveMesh-Box", Vector3(112, 8, 4.5f), Vector3(240, 34, .5f), Vector4(.2f, .25f, .33f, 1));
        // 滑車のリフトはシーンに置いたオブジェクト。使うステージでは位置を合わせ、使わないステージでは隠す
        Object@ lift = scene.GetObject("PulleyLift");
        if (stageId == "warehouse") BuildWarehouse();
        else if (stageId == "battery") BuildBattery();
        else if (stageId == "mine") BuildMine();
        else BuildTutorial();
        if (lift !is null) {
            if (stageId == "warehouse") lift.GetTransform().SetTranslate(Vector3(50, 0, 0));
            else if (stageId != "tutorial") lift.SetActive(false);
        }
    }
    // 道中を照らす最初から灯っている街灯（奥のZ+2.5に置く）
    void LitLamps(const array<Vector3> &in positions) {
        for (uint i = 0; i < positions.length(); ++i) ExpeditionStreetlight(GetScene(), positions[i] + Vector3(0, .5f, 2.5f), i % 2 == 0);
    }
    // 帰還の門（街灯を規定数灯すと格子が消えて通れる）
    void Goal(const Vector3 &in floor) {
        Scene@ scene = GetScene();
        goalPosition = floor + Vector3(0, 1.3f, 0);
        TownMesh(scene, "ActionGateLeft", "PrimitiveMesh-Box", goalPosition + Vector3(-1, 0, 0), Vector3(.25f, 2.8f, .5f), Vector4(.3f, .9f, 1, 1));
        TownMesh(scene, "ActionGateRight", "PrimitiveMesh-Box", goalPosition + Vector3(1, 0, 0), Vector3(.25f, 2.8f, .5f), Vector4(.3f, .9f, 1, 1));
        TownMesh(scene, "ActionGateTop", "PrimitiveMesh-Box", goalPosition + Vector3(0, 1.4f, 0), Vector3(2.25f, .25f, .5f), Vector4(.3f, .9f, 1, 1));
        for (int i = -1; i <= 1; ++i) goalBars.insertLast(TownMesh(scene, "ActionGateBar", "PrimitiveMesh-Box", goalPosition + Vector3(float(i) * .5f, 0, 0), Vector3(.08f, 2.6f, .08f), Vector4(.25f, .28f, .32f, 1)));
        TownLight(scene, goalPosition + Vector3(0, .7f, -1), Vector4(.3f, .9f, 1, 1), 6, "ActionGateLight");
    }
    void Lantern(const Vector3 &in floor) {
        @lantern = ActionLantern(); lantern.Initialize(GetScene(), floor, LanternRadius());
        @lanternZone = ExpeditionLightZone(GetScene(), lantern.position, lantern.radius * .8f);
    }
    void BuildTutorial() {
        Scene@ scene = GetScene();
        // --- 地形 ---
        Ground(-3, 0, 14);
        Ground(0, 30, 0);
        Ground(10, 13, 6.8f, 6.3f, Vector4(.6f, .7f, .85f, 1));       // 能力でしか届かない高台
        Ground(39, 58, 0);
        Ground(42, 48, 4, 1.3f);                                         // しゃがんでくぐる天井
        Ground(58, 92, 0);
        Ground(92, 104, 5);
        Ground(104, 120, 0);
        Ground(120, 130, 5.5f);                                         // 箱を使ったリフトでのみ届く高さ
        Ground(146, 156, 9);
        Ground(172, 224, 11);
        Ground(224, 227, 26);

        // --- 最初から灯っている街灯（道中の明かり。クリア条件の街灯とは別） ---
        // ステージ自体が暗いため、暗い場所（darkLeft〜darkRight）以外の道中に一定間隔で置く。
        // 奥（Z+2.5）に置くので足場やギミックの邪魔にはならない。
        LitLamps({
            Vector3(5, 0, 0), Vector3(27, 0, 0), Vector3(50, 0, 0), Vector3(66, 0, 0), Vector3(84, 0, 0),
            Vector3(108, 0, 0), Vector3(125, 5.5f, 0), Vector3(150, 9, 0), Vector3(176, 11, 0), Vector3(218, 11, 0) });

        // --- 1. 移動・ジャンプ・能力のお試し・街灯1 ---
        Tutorial(-1, 6, "A / D（←→）で移動、Spaceでジャンプ。\nまずは右へ進んでみよう。", "Move with A / D (arrows), jump with Space.\nHead to the right.");
        @trialOrb = ActionGlow(scene, "ActionAbilityOrb", "PrimitiveMesh-UVSphere", Vector3(7.5f, 1.2f, 0), Vector3(.6f, .6f, .6f), Vector4(.45f, .9f, 1, 1));
        Tutorial(6, 14, "光る玉に触れると「超ジャンプ」と「空中ジャンプ」をこのステージだけ試せる。\nS長押しで溜めてジャンプ＝超ジャンプ、空中でもう一度ジャンプ＝空中ジャンプ。\n（本来は街のショップで解放する能力）",
                 "Touch the orb to try Super Jump and Air Jump in this stage.\nHold S then jump for a Super Jump; jump again mid-air for an Air Jump.\n(Normally unlocked at the town shop.)");
        AddResource(2, Vector3(11.5f, 6.8f, 0));
        AddLamp(Vector3(20, 0, 0));
        Tutorial(16, 24, "街灯に触れると光が灯る。\nステージ内の街灯を" + requiredLamps + "つ灯すと、最後の帰還の門が開く。", "Touch a streetlight to light it.\nLight " + requiredLamps + " lamps to open the return gate.");
        ExpeditionCheckpoint(scene, Vector3(25, 0, 0), 1);

        // --- 2. ダッシュ ---
        Tutorial(25, 31, "Shift / K でダッシュ。空中でも着地までに1回使える。\nダッシュ中は無敵。この穴はジャンプ＋ダッシュで越えよう。", "Dash with Shift / K, once in mid-air too.\nYou are invulnerable while dashing. Jump and dash over this pit.");

        // --- 3. しゃがみ・大砲 ---
        Tutorial(39, 44, "S（↓）でしゃがむ。低い隙間はしゃがんでくぐろう。", "Crouch with S (down). Crawl under low gaps.");
        ExpeditionCheckpoint(scene, Vector3(50, 0, 0), 2);
        Tutorial(48, 56, "大砲は撃つ前に砲口が光る。弾はしゃがむとかわせる。\nダッシュですり抜けたり、攻撃で弾や大砲を壊したりもできる。", "The cannon's muzzle glows before it fires. Crouch to dodge.\nYou can also dash through, or break shots and the cannon.");
        ActionCannon@ cannon = ActionCannon(); cannon.Initialize(scene, Vector3(57, 0, 0), -1); cannons.insertLast(cannon);

        // --- 4. トゲ・資材・敵 ---
        ActionSpikes@ spike = ActionSpikes(); spike.Initialize(scene, Vector3(60, 0, 0), 6); spikes.insertLast(spike);
        Tutorial(58, 64, "赤いトゲに触れるとダメージ。飛び越えよう。", "Red spikes hurt. Jump over them.");
        AddResource(1, Vector3(67, 0, 0));
        AddResource(0, Vector3(70, 0, 0));
        Tutorial(64, 71, "J で攻撃。資材を叩くと集まる。\n集めた資材は街づくりに使える。", "Attack with J. Hit resources to collect them.\nMaterials are used to build the town.");
        ExpeditionEnemy(scene, Vector3(65, .6f, 0));
        // 上下する床に載った大砲（床と一緒に動き、弾の高さが変わる）
        ActionMover@ lift = ActionMover(); lift.Initialize(scene, Vector3(74.5f, -.25f, 0), Vector3(74.5f, 2.2f, 0), Vector3(2, .5f, 3), 3.5f); movers.insertLast(lift);
        ActionCannon@ rider = ActionCannon(); rider.Initialize(scene, Vector3(74.5f, 0, 0), -1, lift.obj); rider.interval = 3.2f; cannons.insertLast(rider);
        Tutorial(71, 76, "動く床に載った大砲は床と一緒に動く。弾の高さが変わるので、よく見てかわそう。", "A cannon on a moving platform moves with it. Watch the shot height.");

        // --- 5. 箱・踏みスイッチ・奥から出る足場・街灯2 ---
        ActionBox@ box1 = ActionBox(); box1.Initialize(scene, Vector3(80, .5f, 0)); boxes.insertLast(box1);
        Tutorial(76, 82, "E で箱を持つ／置く。押して運ぶこともできる。\n物を持っている間は攻撃・ダッシュができない。", "Press E to pick up / place the box. You can also push it.\nYou cannot attack or dash while carrying.");
        ActionSwitch@ step = ActionSwitch(); step.Initialize(scene, Vector3(85, 0, 0), "stepA", ActionSwitchTrigger::Step, ActionSwitchMode::Hold); @step.boxes = boxes; switches.insertLast(step);
        ActionPopWall@ pop = ActionPopWall(); pop.Initialize(scene, Vector3(89.5f, 1.3f, 0), Vector3(3, 2.6f, 3), "stepA"); walls.insertLast(pop);
        Tutorial(82, 92, "橙色の板は「踏んでいる間だけ」動くスイッチ。奥から足場がせり出す。\n箱を載せておけば押されたままになる。", "Orange plates work only while pressed; a step slides out from the back.\nLeave the box on it to keep it pressed.");
        AddLamp(Vector3(99, 5, 0));
        ExpeditionCheckpoint(scene, Vector3(95, 5, 0), 3);

        // --- 6. 滑車のリフト ---
        // 右の足場は箱を左に載せたときだけ高台（高さ5）へ跳べる高さまで上がる。
        ActionBox@ box2 = ActionBox(); box2.Initialize(scene, Vector3(106, .5f, 0)); boxes.insertLast(box2);
        // リフト本体はシーンに置いた「PulleyLift」オブジェクト（PulleyLift.as）。位置や伸縮量はInspectorで調整する
        Tutorial(104, 118, "滑車のリフトは重い側が下がり、反対側が上がる。\n箱を左の足場に載せて、上がった右の足場から高台へ跳ぼう。", "On the pulley lift, the heavier side goes down and the other side rises.\nPut the box on the left platform and jump from the raised right one.");

        // --- 7. 浮遊する敵 ---
        ExpeditionCheckpoint(scene, Vector3(124, 5.5f, 0), 4);
        ActionFloater@ floater = ActionFloater(); floater.Initialize(scene, Vector3(133, 4.3f, 0), Vector3(143, 4.3f, 0), 5); floaters.insertLast(floater);
        Tutorial(121, 131, "空を飛ぶ敵は踏むと高く跳ねられる（倒れない）。横から触れるとダメージ。\n踏み台にして右上の高台へ。", "Stomp the flyer to bounce high (it does not fall). Touching its side hurts.\nUse it to reach the high ledge.");

        // --- 8. 攻撃スイッチと親子の動く床 ---
        ActionSwitch@ hit = ActionSwitch(); hit.Initialize(scene, Vector3(153, 9, 0), "moverA", ActionSwitchTrigger::Hit, ActionSwitchMode::Latch); switches.insertLast(hit);
        ActionMover@ parent = ActionMover(); parent.Initialize(scene, Vector3(159, 7.5f, 0), Vector3(169, 7.5f, 0), Vector3(3, .5f, 3), 6, null, "moverA"); movers.insertLast(parent);
        ActionMover@ child = ActionMover(); child.Initialize(scene, Vector3(0, .9f, 0), Vector3(0, 2.6f, 0), Vector3(2, .4f, 3), 2.4f, parent.obj, "moverA"); movers.insertLast(child);
        Tutorial(146, 157, "青い宝石は攻撃で動くスイッチ。緑に光れば入ったまま固定。\n動く床の上でさらに上下する床に乗り継いで、右の高台へ。", "Blue gems are attack switches; green means it stays on.\nRide the platform, then the one moving on top of it.");
        ExpeditionCheckpoint(scene, Vector3(175, 11, 0), 5);

        // --- 9. 暗い場所 ---
        Lantern(Vector3(178, 11, 0));
        Tutorial(172, 183, "この先は暗い。ランタンを E で持つと周りが見える。\n光が当たらないとトゲや仕掛けは見えない。光る目は「影ぼうし」――光の中でしか倒せない。", "It's dark ahead. Press E to carry the lantern.\nHazards only show up in the light. The glowing eyes are a shadow: it can only be beaten in light.");
        BuildDarkness();
        ActionSpikes@ hidden = ActionSpikes(); hidden.Initialize(scene, Vector3(188, 11, 0), 6, true); spikes.insertLast(hidden);
        ExpeditionShadowEnemy(scene, Vector3(196, 11.6f, 0));
        ActionSwitch@ timed = ActionSwitch(); timed.Initialize(scene, Vector3(200, 11, 0), "gateA", ActionSwitchTrigger::Hit, ActionSwitchMode::Timed, 7); switches.insertLast(timed);
        ActionPopWall@ gate = ActionPopWall(); gate.Initialize(scene, Vector3(203.5f, 13, 0), Vector3(1, 4, 3), "gateA", true); walls.insertLast(gate);
        Tutorial(198, 204, "点滅するスイッチは時間制限つき。開いている間に扉を抜けよう。\n（ランタンを持ったままでは攻撃できない。一度置いてから叩こう）", "Blinking switches are timed. Get through while the door is open.\n(You can't attack while holding the lantern; put it down first.)");
        AddLamp(Vector3(209, 11, 0));

        // --- 10. 帰還の門 ---
        Goal(Vector3(220, 11, 0));
        Tutorial(214, 226, "街灯を" + requiredLamps + "つ灯していれば、帰還の門をくぐって街へ戻れる。", "With " + requiredLamps + " lamps lit, walk through the gate to return to town.");
    }
    // ---------------------------------------------------------------- からくり倉庫
    // 教える：箱を踏みスイッチに載せて足場を出す → 応用：攻撃スイッチで扉を開け、箱を滑車のリフトに載せる
    // → ひねり：時間制限の踏みスイッチで橋を出す（箱を載せておけば橋が出たままになる）
    void BuildWarehouse() {
        Scene@ scene = GetScene();
        Ground(-3, 0, 14);
        Ground(0, 19, 0);
        Ground(19, 30, 4.5f);
        Ground(30, 56, 0);
        Ground(56, 70, 5.5f);
        Ground(70, 80, 0);
        Ground(90, 108, 0);
        Ground(108, 111, 20);
        LitLamps({ Vector3(4, 0, 0), Vector3(14, 0, 0), Vector3(24, 4.5f, 0), Vector3(36, 0, 0), Vector3(46, 0, 0),
                   Vector3(62, 5.5f, 0), Vector3(76, 0, 0), Vector3(94, 0, 0), Vector3(104, 0, 0) });

        ActionBox@ box1 = ActionBox(); box1.Initialize(scene, Vector3(6, .5f, 0)); boxes.insertLast(box1);
        ActionSwitch@ step = ActionSwitch(); step.Initialize(scene, Vector3(12, 0, 0), "stepA", ActionSwitchTrigger::Step, ActionSwitchMode::Hold); @step.boxes = boxes; switches.insertLast(step);
        ActionPopWall@ stair = ActionPopWall(); stair.Initialize(scene, Vector3(16.5f, 1.3f, 0), Vector3(3, 2.6f, 3), "stepA"); walls.insertLast(stair);
        Tutorial(0, 18, "箱をスイッチに載せたままにすると、奥から足場が出たままになる。", "Leave the box on the switch to keep the step out.");
        AddLamp(Vector3(26, 4.5f, 0));
        ExpeditionCheckpoint(scene, Vector3(22, 4.5f, 0), 1);

        ActionSwitch@ door = ActionSwitch(); door.Initialize(scene, Vector3(34, 0, 0), "doorA", ActionSwitchTrigger::Hit, ActionSwitchMode::Latch); switches.insertLast(door);
        ActionPopWall@ gate = ActionPopWall(); gate.Initialize(scene, Vector3(40.5f, 2.5f, 0), Vector3(1, 5, 3), "doorA", true); walls.insertLast(gate);
        ActionBox@ box2 = ActionBox(); box2.Initialize(scene, Vector3(44, .5f, 0)); boxes.insertLast(box2);
        Tutorial(31, 56, "青い宝石を叩くと扉が開く。\n箱をリフトの左に載せて、上がった右の足場から高台へ。", "Hit the blue gem to open the door.\nPut the box on the lift's left side and jump from the raised right.");
        AddLamp(Vector3(64, 5.5f, 0));
        ExpeditionCheckpoint(scene, Vector3(59, 5.5f, 0), 2);

        ActionSwitch@ timed = ActionSwitch(); timed.Initialize(scene, Vector3(73, 0, 0), "bridgeA", ActionSwitchTrigger::Step, ActionSwitchMode::Timed, 5); @timed.boxes = boxes; switches.insertLast(timed);
        ActionPopWall@ bridge1 = ActionPopWall(); bridge1.Initialize(scene, Vector3(82.5f, -.25f, 0), Vector3(5, .5f, 3), "bridgeA"); walls.insertLast(bridge1);
        ActionPopWall@ bridge2 = ActionPopWall(); bridge2.Initialize(scene, Vector3(87.5f, -.25f, 0), Vector3(5, .5f, 3), "bridgeA"); walls.insertLast(bridge2);
        ActionBox@ box3 = ActionBox(); box3.Initialize(scene, Vector3(77, .5f, 0)); boxes.insertLast(box3);
        ExpeditionCheckpoint(scene, Vector3(75, 0, 0), 3);
        Tutorial(70, 80, "点滅する踏みスイッチは、離れてから5秒で切れる。急いで橋を渡ろう。\n（箱を載せておけば、橋は出たままになる）", "This blinking plate turns off 5 seconds after you step off. Hurry across.\n(A box on it keeps the bridge out.)");
        AddLamp(Vector3(98, 0, 0));
        Goal(Vector3(105, 0, 0));
    }

    // ---------------------------------------------------------------- 砲台の尾根
    // 教える：大砲の弾をしゃがみ・ジャンプ・ダッシュでかわす（大砲は攻撃で壊せる）
    // → 応用：上下する床に載った大砲とトゲ → 浮遊する敵を踏み台に高台へ
    // → ひねり：動く床で穴を渡りながら、対岸の大砲の弾をかわす
    void BuildBattery() {
        Scene@ scene = GetScene();
        Ground(-3, 0, 14);
        Ground(0, 20, 0);
        Ground(23, 44, 0);
        Ground(60, 76, 6);
        Ground(76, 92, 0);
        Ground(100, 114, 0);
        Ground(114, 117, 20);
        LitLamps({ Vector3(3, 0, 0), Vector3(14, 0, 0), Vector3(30, 0, 0), Vector3(40, 0, 0), Vector3(66, 6, 0),
                   Vector3(84, 0, 0), Vector3(104, 0, 0) });

        ActionCannon@ first = ActionCannon(); first.Initialize(scene, Vector3(19, 0, 0), -1); cannons.insertLast(first);
        Tutorial(0, 20, "弾はしゃがむ・跳ぶ・ダッシュでかわせる。大砲は3回叩くと壊れる。", "Duck, jump or dash past the shots. Three hits break a cannon.");
        AddLamp(Vector3(10, 0, 0));
        ExpeditionCheckpoint(scene, Vector3(24, 0, 0), 1);

        ActionSpikes@ spike = ActionSpikes(); spike.Initialize(scene, Vector3(27, 0, 0), 6); spikes.insertLast(spike);
        ActionMover@ lift = ActionMover(); lift.Initialize(scene, Vector3(37, -.25f, 0), Vector3(37, 2.2f, 0), Vector3(2, .5f, 3), 3.2f); movers.insertLast(lift);
        ActionCannon@ rider = ActionCannon(); rider.Initialize(scene, Vector3(37, 0, 0), -1, lift.obj); rider.interval = 3.0f; cannons.insertLast(rider);
        ExpeditionCheckpoint(scene, Vector3(42, 0, 0), 2);
        ActionFloater@ floater = ActionFloater(); floater.Initialize(scene, Vector3(47, 2.5f, 0), Vector3(57, 2.5f, 0), 4.5f); floaters.insertLast(floater);
        Tutorial(42, 60, "穴の上を飛ぶ敵を踏んで、右の高台へ跳ね上がろう。", "Bounce off the flyer over the pit to reach the high ledge.");
        AddLamp(Vector3(70, 6, 0));
        ExpeditionCheckpoint(scene, Vector3(64, 6, 0), 3);

        ExpeditionEnemy(scene, Vector3(84, .6f, 0));
        ExpeditionCheckpoint(scene, Vector3(80, 0, 0), 4);
        ActionMover@ ferry = ActionMover(); ferry.Initialize(scene, Vector3(93.5f, -.25f, 0), Vector3(98.5f, -.25f, 0), Vector3(3, .5f, 3), 5); movers.insertLast(ferry);
        ActionCannon@ guard = ActionCannon(); guard.Initialize(scene, Vector3(103, 0, 0), -1); guard.interval = 2.2f; cannons.insertLast(guard);
        Tutorial(88, 100, "動く床で穴を渡る間も、対岸の大砲が狙ってくる。床の上でしゃがんでかわそう。", "The cannon across the pit keeps firing while you ride. Crouch on the platform.");
        AddLamp(Vector3(107, 0, 0));
        Goal(Vector3(111, 0, 0));
    }

    // ---------------------------------------------------------------- 影の坑道
    // 坑道全体が暗い。ランタンの光が届く範囲だけ闇が晴れ、見えないトゲと影ぼうしが姿を現す。
    // 灯した街灯の周りも明るくなるので、街灯を灯すほど進みやすくなる。
    void BuildMine() {
        Scene@ scene = GetScene();
        Ground(-3, 0, 16);
        Ground(0, 54, 0, -4, Vector4(.55f, .52f, .5f, 1));
        Ground(57, 100, 0, -4, Vector4(.55f, .52f, .5f, 1));
        Ground(0, 100, 9, 8, Vector4(.4f, .38f, .36f, 1));   // 坑道の天井
        Ground(100, 103, 16);
        LitLamps({ Vector3(3, 0, 0), Vector3(97, 0, 0) });

        Lantern(Vector3(5, 0, 0));
        Tutorial(0, 12, "坑道は真っ暗。ランタンを E で持って進もう。\n街に街灯が多いほど、ランタンの光は広く届く。", "The mine is pitch dark. Carry the lantern (E).\nThe more streetlights your town has, the farther it shines.");
        darkLeft = 10; darkRight = 96; darkBottom = 0; darkTop = 8;
        BuildDarkness();
        ExpeditionCheckpoint(scene, Vector3(8, 0, 0), 1);

        ActionSpikes@ s1 = ActionSpikes(); s1.Initialize(scene, Vector3(18, 0, 0), 6, true); spikes.insertLast(s1);
        ExpeditionShadowEnemy(scene, Vector3(30, .6f, 0));
        AddLamp(Vector3(36, 0, 0));
        ExpeditionCheckpoint(scene, Vector3(40, 0, 0), 2);
        ActionSpikes@ s2 = ActionSpikes(); s2.Initialize(scene, Vector3(46, 0, 0), 8, true); spikes.insertLast(s2);
        Tutorial(50, 58, "足元の穴は光を近づけないと見えない。", "Pits only show up when your light is near.");
        AddLamp(Vector3(60, 0, 0));
        ExpeditionShadowEnemy(scene, Vector3(64, .6f, 0));
        ExpeditionCheckpoint(scene, Vector3(68, 0, 0), 3);

        ActionSwitch@ timed = ActionSwitch(); timed.Initialize(scene, Vector3(72, 0, 0), "gateA", ActionSwitchTrigger::Hit, ActionSwitchMode::Timed, 7); switches.insertLast(timed);
        ActionPopWall@ gate = ActionPopWall(); gate.Initialize(scene, Vector3(75.5f, 4, 0), Vector3(1, 8, 3), "gateA", true); walls.insertLast(gate);
        Tutorial(68, 76, "時間制限の扉。ランタンを一度置いてスイッチを叩き、持ち直して急ごう。", "A timed door. Put the lantern down, hit the switch, grab it and hurry.");
        ActionSpikes@ s3 = ActionSpikes(); s3.Initialize(scene, Vector3(80, 0, 0), 4, true); spikes.insertLast(s3);
        AddLamp(Vector3(86, 0, 0));
        Goal(Vector3(97, 0, 0));
    }

    // 街の街灯の数でランタンの照らす範囲が広がる（より強い闇にはより強い光）
    float LanternRadius() {
        int streetlights = 0;
        Json@ list = state.Buildings();
        if (list !is null) for (uint i = 0; i < list.Size(); ++i) if (list.At(i).GetInt("kind") == 0) ++streetlights;
        return Min(3.2f + float(streetlights) * .25f, 7.0f);
    }
    void AddLamp(const Vector3 &in floor) {
        ActionStreetlight@ lamp = ActionStreetlight(); lamp.Initialize(GetScene(), floor); lamps.insertLast(lamp);
    }
    void AddResource(int kind, const Vector3 &in floor) {
        ActionResourceSpot@ spot = ActionResourceSpot(); @spot.node = ExpeditionResource(); spot.node.Initialize(GetScene(), kind, floor);
        resources.insertLast(spot);
    }
    // 暗い場所：弱い負のライトを格子状に並べて部分的に暗くする。
    // 1つ1つは光源（ランタン・灯した街灯）の近くで弱まるので、光の周りだけ闇に穴が開いたように見える。
    // （以前は強い負のライトを重ねていたため、ランタンの光が打ち消されてほぼ真っ暗だった）
    // 床と壁は辺だけ光らせて形が分かるようにする。
    void BuildDarkness() {
        Scene@ scene = GetScene();
        hasDarkness = true;
        @playerGlow = TownLight(scene, spawn, Vector4(.7f, .8f, 1, 1), 0, "ActionPlayerGlow");
        playerGlow.SetRadius(2.6f); playerGlow.SetCastShadows(false);
        array<Object@>@ glows = scene.GetObjects("ActionPlayerGlow");
        if (glows.length() > 0) @playerGlowObject = glows[glows.length() - 1];
        for (float y = darkBottom + 1.2f; y < darkTop; y += darknessSpacing) {
            for (float x = darkLeft + darknessSpacing * .5f; x < darkRight; x += darknessSpacing) {
                Light@ dark = TownLight(scene, Vector3(x, y, -1.2f), Vector4(1, 1, 1, 1), -darknessStrength, "ActionDarkness");
                dark.SetRadius(darknessSpacing * 1.4f); dark.SetDecay(1); dark.SetCastShadows(false);
                darkLights.insertLast(dark); darkPositions.insertLast(Vector3(x, y, 0));
            }
        }
        // 暗い範囲にかかる地面・壁・天井の前面の辺だけを光らせる（上辺・下辺・左右の縦辺）
        float z = -groundDepth * .5f - .02f;
        for (uint i = 0; i < groundRects.length(); ++i) {
            Vector4 r = groundRects[i];
            float left = Max(r.x, darkLeft), right = Min(r.y, darkRight);
            if (right <= left || r.z < darkBottom - 2 || r.w > darkTop + 1) continue;
            Edge(Vector3((left + right) * .5f, r.z, z), Vector3(right - left, .05f, .02f));
            if (r.w > darkBottom - 1) Edge(Vector3((left + right) * .5f, r.w, z), Vector3(right - left, .05f, .02f));
            float low = Max(r.w, r.z - 3), height = r.z - low;
            if (r.x >= darkLeft && r.x <= darkRight) Edge(Vector3(r.x, low + height * .5f, z), Vector3(.05f, height, .02f));
            if (r.y >= darkLeft && r.y <= darkRight) Edge(Vector3(r.y, low + height * .5f, z), Vector3(.05f, height, .02f));
        }
    }
    // 光源から一定距離の内側では闇のライトを消し、外側へ向かってなめらかに戻す
    void UpdateDarkness() {
        if (!hasDarkness || lantern is null) return;
        array<Vector3> sources = { lantern.position };
        array<float> radii = { lantern.radius * (lantern.carried ? 1.0f : .8f) };
        for (uint i = 0; i < lamps.length(); ++i) if (lamps[i].lit) { sources.insertLast(lamps[i].base + Vector3(0, 2.4f, 0)); radii.insertLast(4.5f); }
        for (uint i = 0; i < darkLights.length(); ++i) {
            float factor = 1;
            for (uint s = 0; s < sources.length(); ++s) {
                Vector3 d = darkPositions[i] - sources[s]; d.z = 0;
                float t = Clamp((d.Length() - radii[s] * .55f) / (radii[s] * .6f), 0, 1);
                factor = Min(factor, t * t * (3 - 2 * t));
            }
            darkLights[i].SetIntensity(-darknessStrength * factor);
        }
        lantern.light.SetIntensity(lanternIntensity);
        if (playerGlowObject !is null) {
            bool inDark = ctx.playerPos.x > darkLeft && ctx.playerPos.x < darkRight;
            playerGlowObject.GetTransform().SetTranslate(ctx.playerPos + Vector3(0, .3f, -1.2f));
            playerGlow.SetIntensity(inDark && !lantern.carried ? .8f : 0);
        }
    }
    void Edge(const Vector3 &in center, const Vector3 &in scale) {
        darkEdges.insertLast(ActionGlow(GetScene(), "ActionDarkEdge", "PrimitiveMesh-Box", center, scale, Vector4(.35f, .55f, .75f, 1)));
    }

    // ---------------------------------------------------------------- 毎フレーム
    void Update() {
        float dt = GetDeltaTime() * GetGameSpeed();
        if (ready && !leaving) state.AdvanceRealTime();
        if (transition.Update(GetDeltaTime())) return;
        if (transition.failed) { leaving = false; transition.failed = false; }
        if (!ready || leaving) return;
        if (IsCommandTriggered("Cancel")) { Leave(false); return; }

        ctx.Refresh(dt);
        // ランタンは持っている物の操作を最優先にする（手放す操作を他のギミックに取られないように）
        if (lantern !is null) {
            lantern.Update(ctx);
            lanternZone.GetTransform().SetTranslate(lantern.position);
            lanternZone.GetTransform().SetScale(Vector3(1, 1, 1) * lantern.radius * .8f);
        }
        UpdateDarkness();
        for (uint i = 0; i < boxes.length(); ++i) boxes[i].Update(ctx);
        for (uint i = 0; i < switches.length(); ++i) switches[i].Update(ctx);
        for (uint i = 0; i < walls.length(); ++i) walls[i].Update(ctx);
        for (uint i = 0; i < movers.length(); ++i) movers[i].Update(ctx);
        for (uint i = 0; i < spikes.length(); ++i) spikes[i].Update(ctx);
        for (uint i = 0; i < cannons.length(); ++i) cannons[i].Update(ctx);
        for (uint i = 0; i < floaters.length(); ++i) floaters[i].Update(ctx);
        for (uint i = 0; i < lamps.length(); ++i) {
            if (lamps[i].Update(ctx)) {
                ++litCount;
                hud.SetLamps(litCount, requiredLamps);
                hud.Popup(lamps[i].base + Vector3(0, 3.2f, 0), TownTr("点灯！", "Lit!"), Vector4(1, .9f, .5f, 1));
                ctx.Notify(litCount >= requiredLamps ? TownTr("帰還の門が開いた！", "The return gate is open!") : TownTr("街灯を灯した！", "Streetlight lit!"), 2.5f);
            }
        }
        UpdateAttack();
        for (uint i = 0; i < resources.length(); ++i) resources[i].node.Update(ctx.dt);
        UpdateTrial();
        UpdateTutorial();
        UpdateGoal();

        // 落下したらチェックポイントへ戻る
        if (ctx.playerPos.y < -6) {
            if (ctx.playerScript !is null) ctx.playerScript.CallMethod("Respawn");
            ctx.Notify(TownTr("チェックポイントへ戻った", "Back to the checkpoint"), 1.5f);
        }
        int hp = 3, maxHp = 3;
        GetScene().GetVariable("Player.Hp", hp); GetScene().GetVariable("Player.MaxHp", maxHp);
        hud.SetHP(hp, maxHp, dt);
        hud.Notice(ctx.messageTimer > 0 ? ctx.message : "");
        hud.Update(dt);
    }
    void UpdateAttack() {
        if (!ctx.attackThisFrame) return;
        // 資材：1回叩くごとに少しずつ手に入る
        for (uint i = 0; i < resources.length(); ++i) {
            ExpeditionResource@ n = resources[i].node;
            if (n.hp <= 0) continue;
            Vector3 target = n.base + Vector3(0, .7f, 0);
            if (!ExpeditionAttackRange(ctx.playerPos, target, ctx.attackFacing)) continue;
            int total = n.kind == 2 ? 12 : 16;
            int share = total / n.maxHP;
            bool broken = n.Damage();
            if (broken) share = total - share * (n.maxHP - 1);
            state.AddResources(n.kind == 0 ? share : 0, n.kind == 1 ? share : 0, n.kind == 2 ? share : 0);
            if (broken) state.Save();
            array<string> keys = { "wood", "stone", "crystal" };
            hud.MaterialGain(n.kind, share, int(state.data.GetInt(keys[uint(n.kind)])));
            Vector4 color = n.kind == 0 ? Vector4(1, .75f, .45f, 1) : (n.kind == 1 ? Vector4(.85f, .9f, 1, 1) : Vector4(.45f, .95f, 1, 1));
            hud.Popup(target + Vector3(0, .8f, 0), "+" + share, color);
            break;
        }
        // 敵：通常の敵は倒せる。影ぼうしは暗闇では弾かれる
        array<string> names = { "GeneratedEnemy", "GeneratedShadowEnemy" };
        for (uint n = 0; n < names.length(); ++n) {
            array<Object@>@ enemies = GetScene().GetObjects(names[n]);
            for (uint i = 0; i < enemies.length(); ++i) {
                SphereCollider@ body; ScriptComponent@ script;
                if (!enemies[i].GetComponent(@body) || !body.IsActive() || !enemies[i].GetComponent(@script)) continue;
                Vector3 target = enemies[i].GetTransform().GetTranslate();
                if (!ExpeditionAttackRange(ctx.playerPos, target, ctx.attackFacing)) continue;
                bool guarded = false; if (script.CallMethod("IsGuarded")) script.GetLastReturnValue(guarded);
                bool request = true; script.SetVariable("requestDefeat", request);
                ctx.Notify(guarded ? TownTr("影ぼうしに攻撃が効かない！光の中で叩こう。", "The shadow shrugs it off! Hit it in the light.") : TownTr("敵を倒した！", "Enemy defeated!"), 2);
                return;
            }
        }
    }
    void UpdateTrial() {
        if (trialTaken || trialOrb is null) return;
        Vector3 p = trialOrb.GetTransform().GetTranslate();
        trialOrb.GetTransform().SetTranslate(Vector3(p.x, 1.2f + Sin(ctx.clock * 2.5f) * .15f, p.z));
        if (!ctx.Near(p, 1.1f)) return;
        trialTaken = true; trialOrb.SetActive(false);
        GetScene().SetVariable("Stage.AbilityTrial", true);
        ctx.Notify(TownTr("超ジャンプ・空中ジャンプを一時的に使えるようになった！", "Super Jump and Air Jump enabled for this stage!"), 3.5f);
        hud.Popup(p + Vector3(0, 1, 0), TownTr("能力お試し", "Ability trial"), Vector4(.45f, .9f, 1, 1));
    }
    void UpdateTutorial() {
        string text;
        for (uint i = 0; i < tutorialText.length(); ++i) {
            if (ctx.playerPos.x >= tutorialFrom[i] && ctx.playerPos.x < tutorialTo[i]) { text = tutorialText[i]; break; }
        }
        hud.ShowDialog(text);
    }
    void UpdateGoal() {
        bool open = litCount >= requiredLamps;
        for (uint i = 0; i < goalBars.length(); ++i) goalBars[i].SetActive(!open);
        Vector3 d = ctx.playerPos - goalPosition;
        if (Abs(d.x) < 1.0f && Abs(d.y) < 1.6f) {
            if (open) { Leave(true); return; }
            ctx.Notify(TownTr("街灯が足りない（", "Not enough lamps (") + litCount + " / " + requiredLamps + TownTr("）", ")"), 1);
        }
    }
    void Leave(bool clear) {
        if (clear && !cleared) {
            cleared = true;
            bool first = !catalog.Cleared(state, stageId);
            state.data.SetBool("actionCleared_" + stageId, true);
            if (stageId == "tutorial") state.data.SetBool("actionTutorialCleared", true);
            state.data.SetInt("actionStagesCleared", int(state.data.GetInt("actionStagesCleared")) + (first ? 1 : 0));
            // クリア報酬（初回のみ多め）。初回クリアでは街の開拓地が外周へ1マス広がる
            state.AddResources(first ? 40 : 10, first ? 30 : 8, first ? 15 : 4);
            bool expanded = false;
            int landReward = stage is null ? 1 : int(stage.GetInt("landReward", 1));
            if (first) for (int i = 0; i < landReward; ++i) if (state.ExpandLand()) expanded = true;
            string name = stage is null ? "" : catalog.Name(stage);
            state.message = expanded ? TownTr("「", "\"") + name + TownTr("」をクリア！開拓地が広がった。", "\" cleared! The town's land has grown.")
                                     : TownTr("「", "\"") + name + TownTr("」をクリアした！", "\" cleared!");
        }
        state.Save();
        GetScene().SetNextSceneName(returnScene);
        leaving = transition.Begin(returnScene);
    }
}

class ActionResourceSpot {
    ExpeditionResource@ node;
}
