#include "../LightTown/TownTransition.as"
#include "../LightTown/TownState.as"
#include "../LightTown/TownSettings.as"
#include "../LightTown/ExpeditionHarvest.as"
#include "ActionCommon.as"
#include "ActionHUD.as"
#include "ActionStages.as"

// アクションステージの進行役。地形とギミックは各ステージのシーンに直接置いてあり
// （地面：ActionGround、ギミック：Assets/Application/Prefabs/Action/ のプレハブ）、このスクリプトは組み立てを行わない。
// 役割：
//   - ステージの情報（ActionStages.json の stageId）からクリアに必要な街灯の数を決め、ギミックへ伝える
//   - 街の街灯の数からランタンの照らす範囲を決める（Action.LanternRadius）
//   - HUD（HP・灯した街灯の数・資材・通知・会話ボックス）の表示
//   - 資材の加算、敵への攻撃、落下時の復帰
//   - 帰還の門をくぐったらクリア処理（初回は開拓地が広がる）をして街へ戻る
// プレイヤーの開始位置は、シーンに置いたPlayerの位置をそのまま使う。
class ActionStageController : ScriptComponentBehavior {
    [SerializeField, Tooltip("このシーンのステージID（ActionStages.json の id）")]
    string stageId = "tutorial";
    [SerializeField, Tooltip("クリアに必要な街灯の数（ActionStages.json に値があればそちらを使う）")]
    int requiredLamps = 3;
    [SerializeField, Tooltip("クリア後・途中帰還で移動するシーン")]
    string returnScene = "CityScene";

    ActionStageCatalog@ catalog = ActionStageCatalog();
    Json@ stage;
    TownTransition@ transition = TownTransition();
    TownState@ state = TownState();
    ActionHUD@ hud = ActionHUD();
    ActionContext@ ctx = ActionContext();
    Vector3 spawn;
    int litCount = 0, resourceSequence = 0;
    float noticeTimer = 0;
    // 看板の文字。新しい文字が使われてフォントの文字表が広がると、既に作った文字の表示が崩れることがあるため、
    // 読み込み直後しばらくは頻繁に、その後は時々、文字を作り直す（街のUIの RefreshLabels と同じ対処）
    array<TextRenderer@>@ signTexts = array<TextRenderer@>();
    float signRefreshTimer = 0, signClock = 0;
    bool ready = false, leaving = false, cleared = false;

    void Start() {
        Scene@ scene = GetScene();
        transition.Initialize(scene);
        if (!state.Initialize(scene)) { LogError("LightTownRules.jsonを読み込めません。"); return; }
        TownApplySettings(scene);
        if (!ctx.Initialize()) { LogError("Playerがありません。"); return; }
        if (catalog.Load()) {
            int index = catalog.Index(stageId);
            if (index >= 0) { @stage = catalog.At(index); requiredLamps = int(stage.GetInt("requiredLamps", requiredLamps)); }
        }
        // ギミックへ伝える値（各ギミックはシーン変数を読む）
        scene.SetVariable("Action.RequiredLamps", requiredLamps);
        scene.SetVariable("Action.LitLamps", 0);
        scene.SetVariable("Action.GoalReached", false);
        scene.SetVariable("Action.LanternRadius", LanternRadius());
        scene.SetVariable("Action.Dialog", "");
        scene.SetVariable("Player.Carrying", false);
        resourceSequence = SceneValue("Action.ResourceSequence", resourceSequence);

        spawn = ctx.player.GetTransform().GetTranslate();
        Object@ camera = scene.GetObject("TownCamera");
        CameraController@ follow;
        if (camera !is null && camera.GetComponent(@follow)) camera.GetTransform().SetTranslate(spawn + follow.GetPositionOffset());
        Object@ cameraTarget = scene.GetObject("CameraTarget");
        if (cameraTarget !is null) cameraTarget.GetTransform().SetTranslate(spawn);
        scene.SetVariable("CheckpointPosition", spawn);
        scene.SetVariable("CheckpointPriority", -1);

        hud.Initialize(scene);
        array<Object@>@ texts = scene.GetObjects("Text Object");
        for (uint i = 0; i < texts.length(); ++i) {
            Object@ parent = texts[i].GetTransform().GetParentObject();
            TextRenderer@ text;
            if (parent !is null && parent.GetName() == "Signboard" && texts[i].GetComponent(@text)) signTexts.insertLast(text);
        }
        hud.SetLamps(0, requiredLamps);
        if (stage !is null) ctx.Notify(catalog.Name(stage), 3);
        ready = true;
    }
    // 街の街灯の数でランタンの照らす範囲が広がる（より強い闇にはより強い光）
    float LanternRadius() { return Min(3.2f + float(state.StreetlightCount()) * .25f, 7.0f); }

    void Update() {
        float dt = GetDeltaTime() * GetGameSpeed();
        if (ready && !leaving) state.AdvanceRealTime();
        if (transition.Update(GetDeltaTime())) return;
        if (transition.failed) { leaving = false; transition.failed = false; }
        if (!ready || leaving) return;
        if (IsCommandTriggered("Cancel")) { Leave(false); return; }
        Scene@ scene = GetScene();
        ctx.Refresh(dt);

        // 灯した街灯の数（ActionLampが増やす）
        int lit = 0;
        lit = SceneValue("Action.LitLamps", lit);
        if (lit != litCount) {
            litCount = lit;
            hud.SetLamps(litCount, requiredLamps);
            Vector3 lamp;
            if (scene.GetVariable("Action.LastLitLamp", lamp)) hud.Popup(lamp + Vector3(0, 3.2f, 0), TownTr("点灯！", "Lit!"), Vector4(1, .9f, .5f, 1));
            ctx.Notify(litCount >= requiredLamps ? TownTr("帰還の門が開いた！", "The return gate is open!") : TownTr("街灯を灯した！", "Streetlight lit!"), 2.5f);
        }
        UpdateResources();
        UpdateAttack();

        // 落下したらチェックポイントへ戻る
        if (ctx.playerPos.y < -6) {
            if (ctx.playerScript !is null) ctx.playerScript.CallMethod("Respawn");
            ctx.Notify(TownTr("チェックポイントへ戻った", "Back to the checkpoint"), 1.5f);
        }
        bool goal = false;
        goal = SceneValue("Action.GoalReached", goal);
        if (goal) { Leave(true); return; }

        // 表示：HP・通知（ギミックがAction.Noticeに書く）・会話ボックス（ActionTutorialZoneがAction.Dialogに書く）
        int hp = 3, maxHp = 3;
        hp = SceneValue("Player.Hp", hp); maxHp = SceneValue("Player.MaxHp", maxHp);
        hud.SetHP(hp, maxHp, dt);
        float noticeTime = 0;
        if (scene.GetVariable("Action.NoticeTime", noticeTime) && noticeTime > 0) {
            string text; text = SceneValue("Action.Notice", text);
            hud.Notice(text); noticeTimer = noticeTime;
            scene.SetVariable("Action.NoticeTime", 0.0f);
        }
        if (noticeTimer > 0) { noticeTimer -= dt; if (noticeTimer <= 0) hud.Notice(""); }
        string dialog; dialog = SceneValue("Action.Dialog", dialog);
        hud.ShowDialog(dialog);
        hud.Update(dt);
        RefreshSigns(dt);
    }
    void RefreshSigns(float dt) {
        if (signTexts.length() == 0) return;
        signClock += dt; signRefreshTimer -= dt;
        if (signRefreshTimer > 0) return;
        signRefreshTimer = signClock < 3 ? .2f : 1.0f;
        for (uint i = 0; i < signTexts.length(); ++i) signTexts[i].SetFontSize(signTexts[i].GetFontSize());
    }
    // 資材（ActionResourceが知らせる）を街の資材へ加え、取得の表示を出す
    void UpdateResources() {
        int sequence = resourceSequence;
        sequence = SceneValue("Action.ResourceSequence", sequence);
        if (sequence == resourceSequence) return;
        resourceSequence = sequence;
        int kind = 0, amount = 0; bool broken = false; Vector3 position;
        kind = SceneValue("Action.ResourceKind", kind);
        amount = SceneValue("Action.ResourceAmount", amount);
        broken = SceneValue("Action.ResourceBroken", broken);
        position = SceneValue("Action.ResourcePosition", position);
        state.AddResources(kind == 0 ? amount : 0, kind == 1 ? amount : 0, kind == 2 ? amount : 0);
        if (broken) state.Save();
        array<string> keys = { "wood", "stone", "crystal" };
        hud.MaterialGain(kind, amount, int(state.data.GetInt(keys[uint(Min(Max(kind, 0), 2))])));
        Vector4 color = kind == 0 ? Vector4(1, .75f, .45f, 1) : (kind == 1 ? Vector4(.85f, .9f, 1, 1) : Vector4(.45f, .95f, 1, 1));
        hud.Popup(position + Vector3(0, .8f, 0), "+" + amount, color);
    }
    // 敵への攻撃：通常の敵は倒せる。影ぼうしは暗闇では弾かれる（Enemy.asの判定）
    void UpdateAttack() {
        if (!ctx.attackThisFrame) return;
        array<string> names = { "GeneratedEnemy", "GeneratedShadowEnemy" };
        for (uint n = 0; n < names.length(); ++n) {
            array<Object@>@ enemies = GetScene().GetObjects(names[n]);
            for (uint i = 0; i < enemies.length(); ++i) {
                SphereCollider@ body; ScriptComponent@ script;
                if (!enemies[i].GetComponent(@body) || !body.IsActive() || !enemies[i].GetComponent(@script)) continue;
                Vector3 target = enemies[i].GetTransform().GetWorldPosition();
                if (!ExpeditionAttackRange(ctx.playerPos, target, ctx.attackFacing)) continue;
                bool guarded = false; if (script.CallMethod("IsGuarded")) script.GetLastReturnValue(guarded);
                bool request = true; script.SetVariable("requestDefeat", request);
                ctx.Notify(guarded ? TownTr("影ぼうしに攻撃が効かない！光の中で叩こう。", "The shadow shrugs it off! Hit it in the light.") : TownTr("敵を倒した！", "Enemy defeated!"), 2);
                return;
            }
        }
    }
    void Leave(bool clear) {
        if (clear && !cleared) {
            cleared = true;
            bool first = !catalog.Cleared(state, stageId);
            state.data.SetBool("actionCleared_" + stageId, true);
            if (stageId == "tutorial") state.data.SetBool("actionTutorialCleared", true);
            state.data.SetInt("actionStagesCleared", int(state.data.GetInt("actionStagesCleared")) + (first ? 1 : 0));
            // クリア報酬（初回のみ多め）。初回クリアでは街の開拓地が外周へ広がる
            state.AddResources(first ? 40 : 10, first ? 30 : 8, first ? 15 : 4);
            bool expanded = false;
            int landReward = stage is null ? 1 : int(stage.GetInt("landReward", 1));
            if (first) for (int i = 0; i < landReward; ++i) if (state.ExpandLand()) expanded = true;
            string name = stage is null ? stageId : catalog.Name(stage);
            state.message = expanded ? TownTr("「", "\"") + name + TownTr("」をクリア！開拓地が広がった。", "\" cleared! The town's land has grown.")
                                     : TownTr("「", "\"") + name + TownTr("」をクリアした！", "\" cleared!");
            // 初回クリアで建てられる建物の段階が上がる（TownState.MaxBuildTier / TowerUnlocked）
            if (first && state.TowerUnlocked() && state.StagesCleared() == int(state.rules.GetInt("stagesForTower", 4)))
                state.message += TownTr("\n光の塔が建てられるようになった！", "\nThe Tower of Light can now be built!");
            else if (first && state.StagesCleared() >= 2 && state.MaxBuildTier() == state.StagesCleared() - 1)
                state.message += TownTr("\n上の段階の建物が建てられるようになった！", "\nHigher-tier buildings are now available!");
        }
        state.Save();
        GetScene().SetNextSceneName(returnScene);
        leaving = transition.Begin(returnScene);
    }
}
