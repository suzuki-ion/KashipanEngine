#include "TownTransition.as"
#include "TownStages.as"
#include "TownPedestrians.as"
#include "ExpeditionHarvest.as"
#include "TownSettings.as"
#include "../Action/ActionStages.as"

// ステージ選択。アクションステージ（ActionStages.json）を道でつないだ地点として並べ、
// 最後に自動生成の「素材集めの遠征」を別の地点として置く。
// アクションステージは街の街灯の数で解放され、初回クリアで街の開拓地が広がる。
class StageSelectController : ScriptComponentBehavior {
    TownTransition@ transition = TownTransition();
    TownState@ state = TownState();
    ActionStageCatalog@ catalog = ActionStageCatalog();
    TownUI@ ui = TownUI();
    array<Object@>@ nodes = array<Object@>();
    array<MeshButton@>@ buttons = array<MeshButton@>();
    array<TextRenderer@>@ labels = array<TextRenderer@>();
    array<Object@>@ labelObjects = array<Object@>();
    array<Vector3>@ positions = array<Vector3>();
    Object@ camera;
    Object@ marker;
    Object@ ring;
    TextRenderer@ title;
    TextRenderer@ description;
    TextRenderer@ detail;
    TextRenderer@ notice;
    int selected = 0;
    float clock = 0;
    bool ready = false, leaving = false;
    Vector3 markerPosition;
    int ExpeditionIndex() { return int(catalog.Count()); }
    int EntryCount() { return int(catalog.Count()) + 1; }
    Object@ Mesh(const string &in name, const string &in mesh, const Vector3 &in p, const Vector3 &in scale, const Vector4 &in color) {
        Object@ o = TownMesh(GetScene(), name, mesh, p, scale, color);
        MeshRenderer@ r;
        o.GetComponent(@r);
        r.SetCastShadows(false);
        return o;
    }
    void Start() {
        transition.Initialize(GetScene());
        if (!state.Initialize(GetScene()) || !catalog.Load()) {
            LogError("Stage selection data could not be loaded.");
            return;
        }
        @camera = GetScene().GetObject("TownCamera");
        ui.Initialize(GetScene());
        ui.Text(TownTr("ステージを選ぶ", "CHOOSE A STAGE"), 28, 20, 30);
        ui.Text(TownTr("街灯を建てるほど新しいステージに挑める。初回クリアで街の開拓地が広がる。",
                       "More streetlights unlock new stages. First clears expand the town's land."),
                30, 65, 18);
        ui.Rect(640, 622, 1260, 170, Vector4(.025f, .06f, .08f, .94f));
        @title = ui.Text("", 30, 552, 25);
        @description = ui.Text("", 30, 590, 18);
        @detail = ui.Text("", 30, 624, 17);
        ui.ButtonArea(TownTr("このステージへ出発", "Start"), 1120, 590, 270, 54, 1000, 574);
        ui.ButtonArea(TownTr("街に戻る [Esc]", "Back to town [Esc]"), 1120, 665, 270, 42, 1000, 651);
        @notice =
            ui.Text(TownTr("地点をクリック / ←→：選択 / Enter：出発", "Click a node / Left-Right: choose / Enter: start"), 30, 676, 16);
        Mesh("StageMapIsland", "PrimitiveMesh-Box", Vector3(0, -.45f, 0), Vector3(21, .7f, 12), Vector4(.16f, .3f, .24f, 1));
        for (int i = 0; i < EntryCount(); ++i) {
            bool expedition = i == ExpeditionIndex();
            Json@ stage = expedition ? null : catalog.At(i);
            Vector3 p = expedition ? Vector3(0, 0, -4.3f) : catalog.Position(stage);
            positions.insertLast(p);
            bool open = expedition || catalog.Unlocked(state, stage);
            Vector4 color = expedition ? Vector4(.4f, .8f, .6f, 1)
                                       : (open ? stage.GetVector4("color", Vector4(.4f, .8f, .6f, 1)) : Vector4(.28f, .3f, .32f, 1));
            if (!expedition && i > 0) {
                Vector3 start = catalog.Position(catalog.At(i - 1));
                for (int j = 0; j <= 20; ++j) {
                    Vector3 point = Math::Lerp(start, p, float(j) / 20);
                    point.z += Sin(float(j) / 20 * 3.14159265f) * .8f;
                    Mesh("StageMapRoute", "PrimitiveMesh-Box", point + Vector3(0, .03f, 0), Vector3(.42f, .10f, .42f),
                         open ? Vector4(.7f, .57f, .3f, 1) : Vector4(.3f, .3f, .3f, 1));
                }
            }
            Object@ node = Mesh("StageNode", "PrimitiveMesh-Cylinder-Closed", p + Vector3(0, .25f, 0), Vector3(2.5f, .45f, 2.5f), color);
            MeshButton@ button;
            node.AddComponent(@button);
            button.SetDisplayCameraObject(camera);
            nodes.insertLast(node);
            buttons.insertLast(button);
            // 地点の目印：クリア済みは灯った街灯、未クリアは消えた街灯、遠征は資材
            if (expedition)
                Mesh("StageResource", ExpeditionResourceModel(0), p + Vector3(0, .5f, 0), Vector3(.65f, .65f, .65f),
                     Vector4(.68f, .38f, .16f, 1));
            else {
                bool done = catalog.Cleared(state, stage.GetString("id"));
                Mesh("StageLampPole", "PrimitiveMesh-Box", p + Vector3(0, 1.1f, 0), Vector3(.12f, 1.5f, .12f), Vector4(.2f, .22f, .26f, 1));
                Object@ bulb = Mesh("StageLamp", "PrimitiveMesh-UVSphere", p + Vector3(0, 1.95f, 0), Vector3(.45f, .45f, .45f),
                                    done ? Vector4(1, .88f, .5f, 1) : Vector4(.25f, .25f, .3f, 1));
                MeshRenderer@ r;
                bulb.GetComponent(@r);
                r.SetMaterialName("TownGridUnlit");
            }
            TextRenderer@ label = ui.Text(expedition ? TownTr("素材集めの遠征", "Gathering run") : catalog.Name(stage), 0, 0, 17);
            labels.insertLast(label);
            labelObjects.insertLast(ui.objects[ui.objects.length() - 1]);
        }
        // 最後に選んだアクションステージ、無ければ最初の未クリアの解放済みステージを選ぶ
        selected = catalog.Index(state.data.GetString("selectedActionStage", "tutorial"));
        if (selected < 0) selected = 0;
        for (int i = 0; i < int(catalog.Count()); ++i) {
            Json@ s = catalog.At(i);
            if (catalog.Unlocked(state, s) && !catalog.Cleared(state, s.GetString("id"))) {
                selected = i;
                break;
            }
        }
        @marker = TownCreateCitizen(GetScene(), "StageTraveler", Vector4(1, .5f, .2f, 1));
        markerPosition = positions[uint(selected)];
        @ring = Mesh("StageSelectionRing", "PrimitiveMesh-Cylinder-Closed", markerPosition + Vector3(0, .08f, 0), Vector3(3.1f, .12f, 3.1f),
                     Vector4(1, .84f, .2f, 1));
        MeshRenderer@ r;
        ring.GetComponent(@r);
        r.SetMaterialName("TownGridUnlit");
        TownLight(GetScene(), Vector3(0, 9, -3), Vector4(1, .9f, .75f, 1), 1.0f, "StageMapLight");
        Light@ fill;
        GetScene().GetObject("StageMapLight").GetComponent(@fill);
        fill.SetRadius(28);
        fill.SetCastShadows(false);
        TownApplySettings(GetScene());
        Object@ screen = GetScene().GetObject("TownScreen");
        DepthOfFieldEffect@ dof;
        MotionBlurEffect@ motion;
        if (screen.GetComponent(@dof)) dof.SetActive(false);
        if (screen.GetComponent(@motion)) motion.SetActive(false);
        Object@ sun = GetScene().GetObject("SceneLight");
        Light@ sunlight;
        if (sun !is null && sun.GetComponent(@sunlight)) {
            sun.GetTransform().SetRotate(Vector3(.9f, -.5f, 0));
            sunlight.SetColor(Vector4(1, .96f, .88f, 1));
            sunlight.SetIntensity(.65f);
        }
        Select(selected);
        ready = true;
    }
    void Select(int index) {
        if (index < 0 || index >= EntryCount()) return;
        selected = index;
        ring.GetTransform().SetTranslate(positions[uint(index)] + Vector3(0, .08f, 0));
        if (index == ExpeditionIndex()) {
            title.SetText(TownTr("素材集めの遠征", "Gathering run"));
            description.SetText(TownTr("自動生成の洞窟を探索して資材を集める。開拓地は広がらない。",
                                       "Explore a generated cave for materials. Does not expand the town."));
            detail.SetText("");
            return;
        }
        Json@ stage = catalog.At(index);
        title.SetText(catalog.Name(stage) +
                      (catalog.Cleared(state, stage.GetString("id")) ? TownTr("　（クリア済み）", "  (cleared)") : ""));
        description.SetText(catalog.Description(stage));
        string reason = catalog.LockReason(state, stage);
        // 未達の条件があれば並べ、すべて満たしていれば条件と初回クリアの報酬を出す
        detail.SetText(reason != "" ? TownTr("未解放：あと ", "Locked: still need ") + reason
                                    : catalog.RequirementText(stage) + TownTr("　初回クリア：開拓地が広がり、建てられる建物が増える",
                                                                              "   First clear: more land and new buildings"));
    }
    void Go(int index) {
        string target = "CityScene";
        if (index >= 0) {
            if (index == ExpeditionIndex())
                target = "ExpeditionScene";
            else {
                Json@ stage = catalog.At(index);
                string reason = catalog.LockReason(state, stage);
                if (reason != "") {
                    notice.SetText(reason);
                    return;
                }
                state.data.SetString("selectedActionStage", stage.GetString("id"));
                target = stage.GetString("scene", "ActionTutorialScene");
            }
        }
        if (!state.Save()) {
            notice.SetText(TownTr("保存に失敗しました。再試行してください。", "Save failed. Please retry."));
            return;
        }
        GetScene().SetNextSceneName(target);
        leaving = transition.Begin(target);
        if (!leaving) notice.SetText(TownTr("シーンの切り替えに失敗しました。", "Unable to change scene."));
    }
    void Update() {
        if (ready && !leaving) state.AdvanceRealTime();
        if (transition.Update(GetDeltaTime())) return;
        if (transition.failed) {
            leaving = false;
            transition.failed = false;
        }
        if (!ready || leaving) return;
        float dt = GetDeltaTime() * GetGameSpeed();
        clock += dt;
        if (IsCommandTriggered("SelectLeft") || IsCommandTriggered("SelectUp")) Select((selected + EntryCount() - 1) % EntryCount());
        if (IsCommandTriggered("SelectRight") || IsCommandTriggered("SelectDown")) Select((selected + 1) % EntryCount());
        for (uint i = 0; i < buttons.length(); ++i)
            if (buttons[i].IsClicked()) Select(int(i));
        int clicked = ui.Clicked();
        if (clicked == 0 || IsCommandTriggered("Submit")) {
            Go(selected);
            return;
        }
        if (clicked == 1 || IsCommandTriggered("Cancel")) {
            Go(-1);
            return;
        }
        markerPosition = Math::Lerp(markerPosition, positions[uint(selected)], TownClamp(dt * 4, 0, 1));
        marker.GetTransform().SetTranslate(markerPosition + Vector3(-.4f, .5f + .025f * Sin(clock * 6), -1.1f));
        ring.GetTransform().SetScale(Vector3(3.1f + .12f * Sin(clock * 3), .12f, 3.1f + .12f * Sin(clock * 3)));
        Quaternion look =
            Math::MakeRotateEuler(Vector3(.65f + .008f * Sin(clock * .23f), -.35f + .016f * Sin(clock * .17f), .003f * Sin(clock * .19f)));
        camera.GetTransform().SetRotateQuaternion(look);
        Quaternion baseLook = Math::MakeRotateEuler(Vector3(.65f, -.35f, 0));
        camera.GetTransform().SetTranslate(-baseLook.RotateVector(Vector3(0, 0, 1)) * 22 + Vector3(.06f * Sin(clock * .13f), -2, 0));
        Camera3D@ lens;
        camera.GetComponent(@lens);
        Matrix4x4 projection;
        projection.MakePerspectiveFovMatrix(lens.GetFovY(), lens.GetAspectRatio(), lens.GetNearClip(), lens.GetFarClip());
        Matrix4x4 view = camera.GetTransform().GetWorldMatrix().Inverse();
        for (uint i = 0; i < labels.length(); ++i) {
            Vector3 p = (positions[i] + Vector3(0, 2.7f, 0)).Transform(view).Transform(projection);
            labelObjects[i].GetTransform().SetTranslate(Vector3((p.x + 1) * 640 - 65, (p.y + 1) * 360, 0));
            labels[i].SetColor(int(i) == selected ? Vector4(1, .9f, .3f, 1) : Vector4(1, 1, 1, 1));
        }
        ui.RefreshLabels();
    }
}
