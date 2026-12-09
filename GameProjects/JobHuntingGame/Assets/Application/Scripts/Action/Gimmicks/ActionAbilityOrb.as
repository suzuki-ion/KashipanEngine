#include "../ActionCommon.as"

// 能力のお試し玉（プレハブ：ActionAbilityOrb）。触れると、このステージの間だけ
// 超ジャンプと空中ジャンプが使えるようになる（シーン変数 Stage.AbilityTrial。本来は街のショップで解放する能力）。
class ActionAbilityOrb : ScriptComponentBehavior {
    ActionContext@ ctx = ActionContext();
    Vector3 start;
    bool taken = false, ready = false;

    void Start() {
        ready = ctx.Initialize();
        start = GetTransform().GetTranslate();
        GetScene().SetVariable("Stage.AbilityTrial", false);
    }
    void Update() {
        if (!ready || taken) return;
        ctx.Refresh(GetDeltaTime() * GetGameSpeed());
        GetTransform().SetTranslate(start + Vector3(0, Sin(ctx.clock * 2.5f) * .15f, 0));
        if (!ctx.Near(GetTransform().GetWorldPosition(), 1.1f)) return;
        taken = true;
        GetScene().SetVariable("Stage.AbilityTrial", true);
        ctx.Notify(TownTr("超ジャンプ・空中ジャンプを一時的に使えるようになった！", "Super Jump and Air Jump enabled for this stage!"), 3.5f);
        GetOwnerObject().SetActive(false);
    }
}
