#include "../LightTown/TownPresentation.as"
#include "../LightTown/TownLanguage.as"

// アクション中のUI。常に出すのは左上のHPバーと街灯の数だけにして、
// 素材は取ったときだけHPバーの下に一時表示する。取った場所にも「+4」などを浮かべる。
class ActionPopup {
    Object@ obj; TextRenderer@ text;
    Vector3 world; float age = 0; Vector4 color;
}
class ActionHUD {
    Scene@ scene;
    TownUI@ ui = TownUI();
    Object@ hpBack; Object@ hpFill; TextRenderer@ hpText;
    TextRenderer@ lampText; Object@ lampIcon;
    Object@ materialIcon; TextRenderer@ materialText; float materialTimer = 0;
    array<Object@>@ materialIcons = array<Object@>();
    TextRenderer@ notice;
    Object@ dialogBack; TextRenderer@ dialogSpeaker; TextRenderer@ dialogText; string dialogCurrent;
    array<ActionPopup@>@ popups = array<ActionPopup@>();
    float hpShown = 1;
    float barLeft = 52, barWidth = 220, barY = 30;

    void Initialize(Scene@ owner) {
        @scene = owner;
        ui.Initialize(owner);
        ui.layer = 40;
        // HPバー（左上）
        ui.Text("HP", 18, 19, 20);
        @hpBack = ui.Rect(barLeft + barWidth * .5f, barY, barWidth + 6, 22, Vector4(.02f, .04f, .06f, .85f));
        @hpFill = ui.Rect(barLeft + barWidth * .5f, barY, barWidth, 16, Vector4(.35f, 1, .45f, 1));
        @hpText = ui.Text("", barLeft + barWidth + 14, 19, 18);
        // 街灯の数（クリア条件）
        @lampIcon = ui.Image("Application/UI/Resources/Light.png", 30, 66, 26);
        @lampText = ui.Text("", 52, 54, 19);
        // 素材を取ったときだけ出す欄
        array<string> icons = { "Wood", "Stone", "Crystal" };
        for (uint i = 0; i < icons.length(); ++i) {
            Object@ icon = ui.Image("Application/UI/Resources/" + icons[i] + ".png", 30, 100, 26);
            icon.SetActive(false); materialIcons.insertLast(icon);
        }
        @materialText = ui.Text("", 52, 88, 19);
        // ギミックの短い通知（上中央）
        @notice = ui.Text("", 470, 18, 20);
        // 会話ボックス（チュートリアル）
        @dialogBack = ui.Rect(640, 646, 820, 104, Vector4(.02f, .05f, .07f, .85f));
        @dialogSpeaker = ui.Text(TownTr("案内人", "Guide"), 248, 600, 17);
        @dialogText = ui.Text("", 248, 624, 20);
        ShowDialog("");
        // 右上に操作の早見表
        ui.Text(TownTr("A/D 移動  Space ジャンプ  Shift/K ダッシュ  S しゃがむ\nJ 攻撃  E 持つ・置く  Esc 街へ帰還",
                       "A/D Move  Space Jump  Shift/K Dash  S Crouch\nJ Attack  E Carry/Place  Esc Return"), 760, 12, 14);
    }

    void SetHP(int hp, int maxHp, float dt) {
        float target = maxHp > 0 ? Clamp(float(hp) / float(maxHp), 0, 1) : 0;
        hpShown = Easing::Lerp(hpShown, target, Clamp(dt * 10, 0, 1));
        float width = barWidth * hpShown;
        hpFill.SetActive(width > 1);
        hpFill.GetTransform().SetTranslate(Vector3(barLeft + width * .5f, ui.canvasHeight - barY, 0));
        hpFill.GetTransform().SetScale(Vector3(width, 16, 1));
        SpriteRenderer@ sprite; hpFill.GetComponent(@sprite);
        sprite.SetInstanceColor(target > .5f ? Vector4(.35f, 1, .45f, 1) : (target > .25f ? Vector4(1, .8f, .25f, 1) : Vector4(1, .3f, .25f, 1)));
        hpText.SetText(hp + " / " + maxHp);
    }
    void SetLamps(int lit, int required) {
        lampText.SetText(TownTr("街灯 ", "Lamps ") + lit + " / " + required + (lit >= required ? TownTr("  帰還の門が開いた！", "  The gate is open!") : ""));
        lampText.SetColor(lit >= required ? Vector4(1, .9f, .45f, 1) : Vector4(.92f, .95f, 1, 1));
    }
    void MaterialGain(int kind, int amount, int total) {
        for (uint i = 0; i < materialIcons.length(); ++i) materialIcons[i].SetActive(int(i) == kind);
        materialText.SetText(ExpeditionResourceLabel(kind) + "  +" + amount + TownTr("（所持 ", "  (total ") + total + TownTr("）", ")"));
        materialTimer = 2.5f;
    }
    void Popup(const Vector3 &in world, const string &in content, const Vector4 &in color) {
        ActionPopup@ p = ActionPopup();
        @p.obj = scene.CreateObject("ActionPopup");
        p.obj.AddComponent(@p.text);
        p.text.SetTargetObject(scene.GetObject("TownCanvas")); p.text.SetPipelineName("Text2D.BlendNormal");
        p.text.SetFontName("NotoSansJP-Regular"); p.text.SetFontSize(24); p.text.SetOutlineWidth(.08f);
        p.text.SetRenderPriority(60); p.text.SetHorizontalAlign(TextHorizontalAlign::Center);
        p.text.SetText(content); p.world = world; p.color = color;
        popups.insertLast(p);
        PlacePopup(p);
    }
    // ワールド座標を画面（1280x720の論理座標、左下原点）へ変換する
    bool WorldToCanvas(const Vector3 &in world, Vector3 &out canvas) {
        Object@ cameraObject = scene.GetObject("TownCamera");
        CameraRenderer@ camera;
        if (cameraObject is null || !cameraObject.GetComponent(@camera)) return false;
        Vector3 ndc = world.Transform(camera.GetViewProjectionMatrix());
        canvas = Vector3((ndc.x * .5f + .5f) * 1280, (ndc.y * .5f + .5f) * 720, 0);
        return true;
    }
    void PlacePopup(ActionPopup@ p) {
        Vector3 canvas;
        if (!WorldToCanvas(p.world + Vector3(0, p.age * 1.2f, 0), canvas)) return;
        p.obj.GetTransform().SetTranslate(canvas);
        float alpha = Clamp(1.4f - p.age, 0, 1);
        p.text.SetColor(Vector4(p.color.x, p.color.y, p.color.z, alpha));
    }
    void Notice(const string &in text) { notice.SetText(text); }
    void ShowDialog(const string &in text) {
        if (text == dialogCurrent && text != "") return;
        dialogCurrent = text;
        bool visible = text != "";
        dialogBack.SetActive(visible);
        dialogSpeaker.SetText(visible ? TownTr("案内人", "Guide") : "");
        dialogText.SetText(text);
    }
    void Update(float dt) {
        if (materialTimer > 0) {
            materialTimer -= dt;
            float alpha = Clamp(materialTimer / .5f, 0, 1);
            materialText.SetColor(Vector4(1, 1, 1, alpha));
            if (materialTimer <= 0) { materialText.SetText(""); for (uint i = 0; i < materialIcons.length(); ++i) materialIcons[i].SetActive(false); }
        }
        for (int i = int(popups.length()) - 1; i >= 0; --i) {
            ActionPopup@ p = popups[uint(i)];
            p.age += dt;
            if (p.age > 1.4f) { scene.DeleteObject(p.obj); popups.removeAt(uint(i)); continue; }
            PlacePopup(p);
        }
        ui.RefreshLabels();
    }
}

string ExpeditionResourceLabel(int kind) { return kind == 0 ? TownTr("木材", "Wood") : (kind == 1 ? TownTr("石材", "Stone") : TownTr("光結晶", "Crystal")); }
