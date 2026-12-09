#include "../ActionCommon.as"

// スイッチ（プレハブ：ActionStepSwitch / ActionHitSwitch）。
// 踏む／攻撃する × 押している間だけ（0）／一度で固定（1）／時間制限（2）。
// オン／オフはシーン変数 Signal.<signal> に書き、扉・壁・動く床が読む。
// 踏むスイッチは、名前が ActionBox のオブジェクト（箱）を載せても押される。
// 見た目：子の「Top」が押されると沈む／光る。時間制限式は残りが少ないほど速く点滅する。
class ActionSwitch : ScriptComponentBehavior {
    [SerializeField, Tooltip("書き込む信号の名前（同じ名前の扉・壁・床が反応する）")]
    string signal = "A";
    [SerializeField, Tooltip("trueなら攻撃で入る（宝石）。falseなら踏むと入る（床の板）")]
    bool attackToActivate = false;
    [SerializeField, Tooltip("0: 押している間だけ / 1: 一度で固定 / 2: 時間制限")]
    int mode = 0;
    [SerializeField, Tooltip("時間制限式で、離れてから（叩いてから）切れるまでの秒数")]
    float duration = 6.0f;

    ActionContext@ ctx = ActionContext();
    Object@ top;
    Vector3 topRest;
    bool on = false, pressed = false, ready = false;
    float timer = 0;

    void Start() {
        ready = ctx.Initialize();
        @top = ActionFindChild(GetOwnerObject(), "Top");
        if (top !is null) topRest = top.GetTransform().GetTranslate();
        ctx.signals.Set(signal, false);
    }
    bool BoxOnPlate(const Vector3 &in floor) {
        array<Object@>@ boxes = GetScene().GetObjects("ActionBox");
        for (uint i = 0; i < boxes.length(); ++i) {
            BoxCollider@ collider;
            if (!boxes[i].IsActive() || !boxes[i].GetComponent(@collider) || !collider.IsActive()) continue; // 持ち上げ中は判定が無効
            Vector3 p = boxes[i].GetTransform().GetWorldPosition();
            if (Abs(p.x - floor.x) < .8f && Abs(p.y - .5f - floor.y) < .35f) return true;
        }
        return false;
    }
    void Update() {
        if (!ready) return;
        ctx.Refresh(GetDeltaTime() * GetGameSpeed());
        Vector3 floor = GetTransform().GetWorldPosition();
        bool wasOn = on;
        if (!attackToActivate) {
            pressed = (Abs(ctx.playerPos.x - floor.x) < .8f && Abs(ctx.PlayerFeet() - floor.y) < .3f) || BoxOnPlate(floor);
            if (mode == 0) on = pressed;
            else if (pressed) { on = true; timer = duration; }
        } else if (ctx.AttackHits(floor + Vector3(0, 1.0f, 0), 2.1f)) {
            if (mode == 0) on = !on;
            else { on = true; timer = duration; }
        }
        if (mode == 2 && on && !(!attackToActivate && pressed)) {
            timer -= ctx.dt;
            if (timer <= 0) on = false;
        }
        if (on != wasOn) ctx.Notify(on ? TownTr("スイッチが入った！", "Switch on!") : TownTr("スイッチが切れた", "Switch off"), 1.5f);
        ctx.signals.Set(signal, on);
        if (top is null) return;
        bool blink = true;
        if (mode == 2 && on) blink = Sin(ctx.clock * (6 + (1 - timer / Max(duration, .01f)) * 22)) > -0.3f;
        Vector4 offColor = attackToActivate ? Vector4(.2f, .5f, 1, 1) : Vector4(1, .55f, .15f, 1);
        Vector4 onColor = mode == 1 ? Vector4(.4f, 1, .45f, 1) : Vector4(1, 1, .55f, 1);
        ActionSetColor(top, on && blink ? onColor : offColor * (on ? .5f : 1.0f));
        if (!attackToActivate) top.GetTransform().SetTranslate(topRest - Vector3(0, on || pressed ? .08f : 0, 0));
    }
}
