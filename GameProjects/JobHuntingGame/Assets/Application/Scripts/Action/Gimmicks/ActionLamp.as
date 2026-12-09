#include "../ActionCommon.as"

// クリア条件の街灯（プレハブ：ActionLamp）。触れると灯る。オブジェクトの位置が足元。
// 灯すとシーン変数 Action.LitLamps を1増やし（ActionStageControllerが数えて帰還の門を開く）、
// 子の「LightZone」を有効にして周りを光の範囲にする（影ぼうし・見えないトゲ・暗い場所に効く）。
// 子の「Bulb」が電球、「Light」が点光源。
class ActionLamp : ScriptComponentBehavior {
    [SerializeField, Tooltip("灯したときの光の強さ")]
    float intensity = 6.0f;

    ActionContext@ ctx = ActionContext();
    Object@ bulb; Object@ zone; Light@ light;
    bool lit = false, ready = false;
    float pulse = 0;

    void Start() {
        ready = ctx.Initialize();
        @bulb = ActionFindChild(GetOwnerObject(), "Bulb");
        @zone = ActionFindChild(GetOwnerObject(), "LightZone");
        Object@ lightObject = ActionFindChild(GetOwnerObject(), "Light");
        if (lightObject !is null) lightObject.GetComponent(@light);
        if (light !is null) light.SetIntensity(0);
        if (zone !is null) zone.SetActive(false);
    }
    void Update() {
        if (!ready) return;
        ctx.Refresh(GetDeltaTime() * GetGameSpeed());
        if (!lit) {
            if (bulb !is null) ActionSetColor(bulb, Vector4(.25f, .25f, .3f, 1) + Vector4(.15f, .15f, .1f, 0) * (Sin(ctx.clock * 3) * .5f + .5f));
            if (ctx.Near(GetTransform().GetWorldPosition() + Vector3(0, 1, 0), 1.3f)) Ignite();
            return;
        }
        if (pulse > 0) pulse -= ctx.dt;
        if (light !is null) light.SetIntensity(intensity + (pulse > 0 ? pulse * 25 : 0));
    }
    void Ignite() {
        lit = true; pulse = .6f;
        if (bulb !is null) ActionSetColor(bulb, Vector4(1, .9f, .55f, 1));
        if (zone !is null) zone.SetActive(true);
        int count = 0;
        count = SceneValue("Action.LitLamps", count);
        GetScene().SetVariable("Action.LitLamps", count + 1);
        // 点灯の表示（ポップアップ）はコントローラーが出すため、位置を伝える
        GetScene().SetVariable("Action.LastLitLamp", GetTransform().GetWorldPosition());
    }
}
