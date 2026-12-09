#include "../ActionCommon.as"

// ランタン（プレハブ：ActionLantern）。Eで持つ／置く。持っている間は手がふさがり、箱は持てず攻撃・ダッシュもできない。
// 子の「Light」が点光源、「LightZone」が光の範囲（影ぼうし・見えないトゲ・暗い場所に効く）。
// 照らす半径はシーン変数 Action.LanternRadius（街の街灯の数からActionStageControllerが決める）に従う。
class ActionLantern : ScriptComponentBehavior {
    [SerializeField, Tooltip("光の強さ")]
    float intensity = 4.0f;

    ActionContext@ ctx = ActionContext();
    Object@ zone; Light@ light;
    Vector3 spawn, position;
    bool carried = false, ready = false;
    float radius = 3.2f;

    void Start() {
        ready = ctx.Initialize();
        spawn = GetTransform().GetTranslate(); position = spawn;
        @zone = ActionFindChild(GetOwnerObject(), "LightZone");
        Object@ lightObject = ActionFindChild(GetOwnerObject(), "Light");
        if (lightObject !is null) lightObject.GetComponent(@light);
    }
    void Update() {
        if (!ready) return;
        ctx.Refresh(GetDeltaTime() * GetGameSpeed());
        radius = SceneValue("Action.LanternRadius", radius);
        if (carried) {
            position = ctx.playerPos + Vector3(ctx.facing * .55f, .35f, -.45f);
            if (ctx.ConsumeInteract()) {
                carried = false; ctx.SetCarrying(false);
                position = ctx.playerPos + Vector3(ctx.facing * .9f, -.55f, 0);
                ctx.Notify(TownTr("ランタンを置いた", "Put the lantern down"), 1.2f);
            }
        } else if (!ctx.carrying && ctx.Near(position, 1.5f) && ctx.ConsumeInteract()) {
            carried = true; ctx.SetCarrying(true);
            ctx.Notify(TownTr("ランタンを持った（Eで置く）", "Took the lantern (E to place)"), 1.6f);
        }
        if (position.y < -8) { position = spawn; carried = false; ctx.SetCarrying(false); }
        GetTransform().SetTranslate(position);
        GetScene().SetVariable("Action.LanternCarried", carried);
        if (light !is null) { light.SetIntensity(intensity); light.SetRadius(radius * 1.5f + 1); }
        if (zone !is null) { float r = radius * (carried ? 1.0f : .8f); zone.GetTransform().SetScale(Vector3(r, r, r)); }
    }
}
