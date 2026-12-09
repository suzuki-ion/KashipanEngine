#include "../ActionCommon.as"
#include "../../LightTown/ExpeditionHarvest.as"

// 資材（プレハブ：ActionResource）。オブジェクトの位置が足元。kindは 0:木材 / 1:石材 / 2:光結晶。
// 攻撃するたびに少しずつ手に入る。手に入れた量はシーン変数 Action.Resource* でActionStageControllerへ伝え、
// コントローラーが街の資材に加えて表示する。子の「Preview」はエディターで位置を見るための目印（実行時は隠す）。
class ActionResource : ScriptComponentBehavior {
    [SerializeField, Tooltip("資材の種類（0: 木材 / 1: 石材 / 2: 光結晶）")]
    int kind = 0;

    ActionContext@ ctx = ActionContext();
    ExpeditionResource@ node;
    bool ready = false;

    void Start() {
        ready = ctx.Initialize();
        Object@ preview = ActionFindChild(GetOwnerObject(), "Preview");
        if (preview !is null) preview.SetActive(false);
        @node = ExpeditionResource();
        node.Initialize(GetScene(), Min(Max(kind, 0), 2), GetTransform().GetWorldPosition());
    }
    void Update() {
        if (!ready) return;
        ctx.Refresh(GetDeltaTime() * GetGameSpeed());
        node.Update(ctx.dt);
        if (!ctx.attackThisFrame || node.hp <= 0) return;
        Vector3 target = node.base + Vector3(0, .7f, 0);
        if (!ExpeditionAttackRange(ctx.playerPos, target, ctx.attackFacing)) return;
        int total = node.kind == 2 ? 12 : 16;
        int share = total / node.maxHP;
        bool broken = node.Damage();
        if (broken) share = total - share * (node.maxHP - 1);
        // コントローラーへ知らせる（連番が変わったら処理される）
        int sequence = 0;
        sequence = SceneValue("Action.ResourceSequence", sequence);
        GetScene().SetVariable("Action.ResourceKind", node.kind);
        GetScene().SetVariable("Action.ResourceAmount", share);
        GetScene().SetVariable("Action.ResourceBroken", broken);
        GetScene().SetVariable("Action.ResourcePosition", target);
        GetScene().SetVariable("Action.ResourceSequence", sequence + 1);
    }
}
