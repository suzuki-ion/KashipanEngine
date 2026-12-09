#include "../ActionCommon.as"

// 箱（プレハブ：ActionBox）。押して運ぶ・Eで持って運ぶ。上に乗れる（GroundBox）。
// 滑車のリフトや踏むスイッチは、オブジェクト名「ActionBox」でこの箱を見つける（名前は変えないこと）。
// 1m四方の箱として扱う（オブジェクトのスケールは(1,1,1)のまま使う）。
class ActionBox : ScriptComponentBehavior {
    [SerializeField, Tooltip("横から押したときに動く速さ（m/秒）")]
    float pushSpeed = 3.2f;

    ActionContext@ ctx = ActionContext();
    Vector3 spawn, position;
    float velocityY = 0, half = .5f;
    bool carried = false, ready = false;

    void Start() {
        ready = ctx.Initialize();
        spawn = GetTransform().GetTranslate(); position = spawn;
    }
    void SetCollider(bool active) {
        BoxCollider@ box;
        if (GetComponent(@box)) box.SetActive(active);
    }
    bool Blocked(const Vector3 &in center) {
        CollisionShape3D shape;
        shape.type = CollisionShapeType3D::Box;
        shape.center = center;
        shape.halfExtents = Vector3(half - .02f, half - .02f, .45f);
        array<CollisionHit@>@ hits = QueryCollision3D(shape, false, GetOwnerObject());
        for (uint i = 0; i < hits.length(); ++i) {
            if (hits[i].otherCollider is null || hits[i].otherObject is null) continue;
            if (hits[i].otherCollider.GetTag() == Tag("GroundBox") && hits[i].penetration > .002f) return true;
        }
        return false;
    }
    void Update() {
        if (!ready) return;
        ctx.Refresh(GetDeltaTime() * GetGameSpeed());
        if (carried) {
            position = ctx.playerPos + Vector3(0, ctx.crouching ? 1.0f : 1.55f, 0);
            GetTransform().SetTranslate(position);
            if (ctx.ConsumeInteract()) Drop();
            return;
        }
        // 持ち上げ：近くで操作ボタン（ほかの物を持っていなければ）
        if (!ctx.carrying && ctx.Near(position, 1.7f) && Abs(position.y - ctx.playerPos.y) < 1.6f && ctx.ConsumeInteract()) {
            carried = true; velocityY = 0; SetCollider(false); ctx.SetCarrying(true);
            ctx.Notify(TownTr("箱を持った（Eで置く）", "Picked up the box (E to place)"), 1.6f);
            return;
        }
        // 押す：接地中に箱の横から押し込む
        float dx = position.x - ctx.playerPos.x;
        bool beside = Abs(dx) < half + .5f + .12f && Abs(dx) > half + .2f && Abs((position.y - half) - ctx.PlayerFeet()) < .45f;
        if (!ctx.carrying && ctx.grounded && beside && ctx.moveInput * dx > 0 && Abs(ctx.moveInput) > .2f) {
            Vector3 next = position + Vector3(Sign(dx) * pushSpeed * ctx.dt, 0, 0);
            if (!Blocked(next)) position = next;
        }
        // 動く床やリフトにめり込んだら、上へ押し出す
        if (Blocked(position)) {
            for (int k = 1; k <= 12; ++k) {
                Vector3 up = position + Vector3(0, .05f * float(k), 0);
                if (!Blocked(up)) { position = up; velocityY = 0; break; }
            }
        }
        // 落下と着地
        velocityY = Max(velocityY - 30 * ctx.dt, -20.0f);
        Vector3 next = position + Vector3(0, velocityY * ctx.dt, 0);
        if (Blocked(next)) {
            float low = 0, high = 1;
            for (uint i = 0; i < 6; ++i) { float mid = (low + high) * .5f; if (Blocked(position + Vector3(0, velocityY * ctx.dt * mid, 0))) high = mid; else low = mid; }
            position = position + Vector3(0, velocityY * ctx.dt * low, 0);
            velocityY = 0;
        } else position = next;
        if (position.y < -8) { position = spawn; velocityY = 0; ctx.Notify(TownTr("箱が元の場所に戻った", "The box returned to its spot"), 1.5f); }
        GetTransform().SetTranslate(position);
    }
    void Drop() {
        // 正面の足元に置く。塞がっていれば少し高い位置、それも無理なら頭上で手放す
        array<Vector3> candidates = { ctx.playerPos + Vector3(ctx.facing * 1.15f, -.45f, 0), ctx.playerPos + Vector3(ctx.facing * 1.15f, .6f, 0), ctx.playerPos + Vector3(0, 1.6f, 0) };
        for (uint i = 0; i < candidates.length(); ++i) {
            if (Blocked(candidates[i])) continue;
            position = candidates[i]; carried = false; velocityY = 0; SetCollider(true); ctx.SetCarrying(false);
            GetTransform().SetTranslate(position);
            return;
        }
        ctx.Notify(TownTr("ここには置けない", "No room to place it"), 1.2f);
    }
}
