#include "../LightTown/TownTransition.as"
#include "../LightTown/TownState.as"
#include "../LightTown/TownSettings.as"
#include "../LightTown/ExpeditionHarvest.as"
#include "ActionGimmicks.as"
#include "ActionHUD.as"

// 試作の手作りアクションステージ（チュートリアル）。
// ゲーム開始時に最初に遊ぶステージで、会話ボックスで操作とギミックを順番に紹介する。
// ステージ内の街灯を規定数灯すと帰還の門が開き、くぐると街へ戻る（クリア報酬あり）。
//
// 区間（左から）:
//   1. 移動・ジャンプ / 能力のお試し（超ジャンプ・空中ジャンプ） / 街灯1
//   2. ダッシュで越える穴
//   3. しゃがんでくぐる隙間 / 大砲（弾はしゃがむとかわせる）
//   4. トゲ / 資材 / 通常の敵
//   5. 箱と「踏んでいる間だけ」のスイッチ → 奥から足場がせり出す / 街灯2
//   6. シーソー（箱を載せて反対側を持ち上げる）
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
    float darknessStrength = 0.6f;
    [SerializeField, Tooltip("闇のライトを並べる間隔。小さいほどむらが減るがライトが増える")]
    float darknessSpacing = 3.0f;
    [SerializeField, Tooltip("ランタンの光の強さ")]
    float lanternIntensity = 7.0f;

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
    array<ActionSeesaw@>@ seesaws = array<ActionSeesaw@>();
    array<ActionMover@>@ movers = array<ActionMover@>();
    array<ActionStreetlight@>@ lamps = array<ActionStreetlight@>();
    array<ActionResourceSpot@>@ resources = array<ActionResourceSpot@>();
    ActionLantern@ lantern;
    Object@ lanternZone;
    Object@ trialOrb; bool trialTaken = false;
    array<Object@>@ darkEdges = array<Object@>();
    float darkLeft = 182, darkRight = 214, darkBottom = 11, darkTop = 21;
    array<Light@>@ darkLights = array<Light@>();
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

        Build();

        Vector3 spawn = Vector3(2.5f, 1.05f, 0);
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
        ready = true;
    }

    // ---------------------------------------------------------------- ステージ構築
    Object@ Ground(float x0, float x1, float top, float bottom = -4, const Vector4 &in color = Vector4(.78f, .76f, .72f, 1)) {
        return ActionBlock(GetScene(), "ActionGround", Vector3((x0 + x1) * .5f, (top + bottom) * .5f, 0), Vector3(x1 - x0, top - bottom, 3), color);
    }
    void Tutorial(float from, float to, const string &in jp, const string &in en) {
        tutorialFrom.insertLast(from); tutorialTo.insertLast(to); tutorialText.insertLast(TownTr(jp, en));
    }
    void Build() {
        Scene@ scene = GetScene();
        // 背景の壁と遠景
        TownMesh(scene, "ActionBackdrop", "PrimitiveMesh-Box", Vector3(112, 8, 4.5f), Vector3(240, 34, .5f), Vector4(.2f, .25f, .33f, 1));

        // --- 地形 ---
        Ground(-3, 0, 14);
        Ground(0, 30, 0);
        Ground(10, 13, 6.8f, 6.3f, Vector4(.6f, .7f, .85f, 1));       // 能力でしか届かない高台
        Ground(39, 58, 0);
        Ground(42, 48, 4, 1.3f);                                         // しゃがんでくぐる天井
        Ground(58, 92, 0);
        Ground(92, 104, 5);
        Ground(104, 120, 0);
        Ground(120, 130, 5);
        Ground(146, 156, 9);
        Ground(172, 224, 11);
        Ground(224, 227, 26);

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

        // --- 6. シーソー ---
        ActionBox@ box2 = ActionBox(); box2.Initialize(scene, Vector3(106, .5f, 0)); boxes.insertLast(box2);
        ActionSeesaw@ seesaw = ActionSeesaw(); seesaw.Initialize(scene, Vector3(112, 1.2f, 0)); @seesaw.boxes = boxes; seesaws.insertLast(seesaw);
        Tutorial(104, 118, "シーソーは重い物を載せると傾く。\n箱を左側に載せて、持ち上がった右側から高台へ跳ぼう。", "The seesaw tilts under heavy weight.\nPut the box on the left and jump from the raised right end.");

        // --- 7. 浮遊する敵 ---
        ExpeditionCheckpoint(scene, Vector3(124, 5, 0), 4);
        ActionFloater@ floater = ActionFloater(); floater.Initialize(scene, Vector3(133, 4.3f, 0), Vector3(143, 4.3f, 0), 5); floaters.insertLast(floater);
        Tutorial(121, 131, "空を飛ぶ敵は踏むと高く跳ねられる（倒れない）。横から触れるとダメージ。\n踏み台にして右上の高台へ。", "Stomp the flyer to bounce high (it does not fall). Touching its side hurts.\nUse it to reach the high ledge.");

        // --- 8. 攻撃スイッチと親子の動く床 ---
        ActionSwitch@ hit = ActionSwitch(); hit.Initialize(scene, Vector3(153, 9, 0), "moverA", ActionSwitchTrigger::Hit, ActionSwitchMode::Latch); switches.insertLast(hit);
        ActionMover@ parent = ActionMover(); parent.Initialize(scene, Vector3(159, 7.5f, 0), Vector3(169, 7.5f, 0), Vector3(3, .5f, 3), 6, null, "moverA"); movers.insertLast(parent);
        ActionMover@ child = ActionMover(); child.Initialize(scene, Vector3(0, .9f, 0), Vector3(0, 2.6f, 0), Vector3(2, .4f, 3), 2.4f, parent.obj, "moverA"); movers.insertLast(child);
        Tutorial(146, 157, "青い宝石は攻撃で動くスイッチ。緑に光れば入ったまま固定。\n動く床の上でさらに上下する床に乗り継いで、右の高台へ。", "Blue gems are attack switches; green means it stays on.\nRide the platform, then the one moving on top of it.");
        ExpeditionCheckpoint(scene, Vector3(175, 11, 0), 5);

        // --- 9. 暗い場所 ---
        @lantern = ActionLantern(); lantern.Initialize(scene, Vector3(178, 11, 0), LanternRadius());
        @lanternZone = ExpeditionLightZone(scene, lantern.position, lantern.radius * .8f);
        Tutorial(172, 183, "この先は暗い。ランタンを E で持つと周りが見える。\n光が当たらないとトゲや仕掛けは見えない。光る目は「影ぼうし」――光の中でしか倒せない。", "It's dark ahead. Press E to carry the lantern.\nHazards only show up in the light. The glowing eyes are a shadow: it can only be beaten in light.");
        BuildDarkness();
        ActionSpikes@ hidden = ActionSpikes(); hidden.Initialize(scene, Vector3(188, 11, 0), 6, true); spikes.insertLast(hidden);
        ExpeditionShadowEnemy(scene, Vector3(196, 11.6f, 0));
        ActionSwitch@ timed = ActionSwitch(); timed.Initialize(scene, Vector3(200, 11, 0), "gateA", ActionSwitchTrigger::Hit, ActionSwitchMode::Timed, 7); switches.insertLast(timed);
        ActionPopWall@ gate = ActionPopWall(); gate.Initialize(scene, Vector3(203.5f, 13, 0), Vector3(1, 4, 3), "gateA", true); walls.insertLast(gate);
        Tutorial(198, 204, "点滅するスイッチは時間制限つき。開いている間に扉を抜けよう。\n（ランタンを持ったままでは攻撃できない。一度置いてから叩こう）", "Blinking switches are timed. Get through while the door is open.\n(You can't attack while holding the lantern; put it down first.)");
        AddLamp(Vector3(209, 11, 0));

        // --- 10. 帰還の門 ---
        TownMesh(scene, "ActionGateLeft", "PrimitiveMesh-Box", goalPosition + Vector3(-1, 0, 0), Vector3(.25f, 2.8f, .5f), Vector4(.3f, .9f, 1, 1));
        TownMesh(scene, "ActionGateRight", "PrimitiveMesh-Box", goalPosition + Vector3(1, 0, 0), Vector3(.25f, 2.8f, .5f), Vector4(.3f, .9f, 1, 1));
        TownMesh(scene, "ActionGateTop", "PrimitiveMesh-Box", goalPosition + Vector3(0, 1.4f, 0), Vector3(2.25f, .25f, .5f), Vector4(.3f, .9f, 1, 1));
        for (int i = -1; i <= 1; ++i) goalBars.insertLast(TownMesh(scene, "ActionGateBar", "PrimitiveMesh-Box", goalPosition + Vector3(float(i) * .5f, 0, 0), Vector3(.08f, 2.6f, .08f), Vector4(.25f, .28f, .32f, 1)));
        TownLight(scene, goalPosition + Vector3(0, .7f, -1), Vector4(.3f, .9f, 1, 1), 6, "ActionGateLight");
        Tutorial(214, 226, "街灯を" + requiredLamps + "つ灯していれば、帰還の門をくぐって街へ戻れる。", "With " + requiredLamps + " lamps lit, walk through the gate to return to town.");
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
        for (float y = darkBottom + 1.2f; y < darkTop; y += darknessSpacing) {
            for (float x = darkLeft + darknessSpacing * .5f; x < darkRight; x += darknessSpacing) {
                Light@ dark = TownLight(scene, Vector3(x, y, -1.2f), Vector4(1, 1, 1, 1), -darknessStrength, "ActionDarkness");
                dark.SetRadius(darknessSpacing * 1.4f); dark.SetDecay(1); dark.SetCastShadows(false);
                darkLights.insertLast(dark); darkPositions.insertLast(Vector3(x, y, 0));
            }
        }
        // 床の上辺と前面の下辺、扉の輪郭
        Edge(Vector3((darkLeft + darkRight) * .5f, darkBottom, -1.52f), Vector3(darkRight - darkLeft, .05f, .02f));
        Edge(Vector3((darkLeft + darkRight) * .5f, darkBottom - .6f, -1.52f), Vector3(darkRight - darkLeft, .03f, .02f));
    }
    // 光源から一定距離の内側では闇のライトを消し、外側へ向かってなめらかに戻す
    void UpdateDarkness() {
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
        lantern.Update(ctx);
        lanternZone.GetTransform().SetTranslate(lantern.position);
        lanternZone.GetTransform().SetScale(Vector3(1, 1, 1) * lantern.radius * .8f);
        UpdateDarkness();
        for (uint i = 0; i < boxes.length(); ++i) boxes[i].Update(ctx);
        for (uint i = 0; i < switches.length(); ++i) switches[i].Update(ctx);
        for (uint i = 0; i < walls.length(); ++i) walls[i].Update(ctx);
        for (uint i = 0; i < movers.length(); ++i) movers[i].Update(ctx);
        for (uint i = 0; i < seesaws.length(); ++i) seesaws[i].Update(ctx);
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
        if (trialTaken) return;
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
            bool first = !state.data.GetBool("actionTutorialCleared");
            state.data.SetBool("actionTutorialCleared", true);
            state.data.SetInt("actionStagesCleared", int(state.data.GetInt("actionStagesCleared")) + (first ? 1 : 0));
            // クリア報酬（初回のみ多め）
            state.AddResources(first ? 40 : 10, first ? 30 : 8, first ? 15 : 4);
            state.message = first ? TownTr("最初のステージをクリア！街の開拓を始めよう。", "First stage cleared! Start building the town.") : TownTr("ステージをクリアした！", "Stage cleared!");
        }
        state.Save();
        GetScene().SetNextSceneName(returnScene);
        leaving = transition.Begin(returnScene);
    }
}

class ActionResourceSpot {
    ExpeditionResource@ node;
}
