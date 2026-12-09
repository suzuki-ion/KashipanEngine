#include "../ActionCommon.as"

// 帰還の門（プレハブ：ActionGoal）。オブジェクトの位置が足元。
// 灯した街灯の数（Action.LitLamps）が必要数（Action.RequiredLamps）に届くと格子（子の「Bar0〜Bar2」）が消えて通れる。
// くぐるとシーン変数 Action.GoalReached を立てる（クリア処理と街への帰還はActionStageControllerが行う）。
class ActionGoal : ScriptComponentBehavior {
    ActionContext@ ctx = ActionContext();
    array<Object@>@ bars = array<Object@>();
    bool ready = false;
    float noticeCooldown = 0;

    void Start() {
        ready = ctx.Initialize();
        for (int i = 0; i < 3; ++i) { Object@ bar = ActionFindChild(GetOwnerObject(), "Bar" + i); if (bar !is null) bars.insertLast(bar); }
    }
    void Update() {
        if (!ready) return;
        ctx.Refresh(GetDeltaTime() * GetGameSpeed());
        int lit = 0, required = 3;
        lit = SceneValue("Action.LitLamps", lit);
        required = SceneValue("Action.RequiredLamps", required);
        bool open = lit >= required;
        for (uint i = 0; i < bars.length(); ++i) bars[i].SetActive(!open);
        if (noticeCooldown > 0) noticeCooldown -= ctx.dt;
        Vector3 d = ctx.playerPos - (GetTransform().GetWorldPosition() + Vector3(0, 1.3f, 0));
        if (Abs(d.x) < 1.0f && Abs(d.y) < 1.6f) {
            if (open) { GetScene().SetVariable("Action.GoalReached", true); return; }
            if (noticeCooldown <= 0) {
                ctx.Notify(TownTr("街灯が足りない（", "Not enough lamps (") + lit + " / " + required + TownTr("）", ")"), 1);
                noticeCooldown = 1;
            }
        }
    }
}
