#include "../ActionCommon.as"

// 大砲（プレハブ：ActionCannon）。敵として置く固定砲台。オブジェクトの位置が足元。
// 撃つ前に子の「Muzzle」が光る（予兆）。弾は足元から1.45mの高さを飛ぶので、しゃがむとかわせる。
// 動く床（ActionMover）の子として置くと一緒に動く。攻撃hp回で壊れる。
// facingが+1なら右向き（子の「Barrel」「Muzzle」を左右反転する）。
class ActionCannon : ScriptComponentBehavior {
    [SerializeField, Tooltip("向き（-1: 左に撃つ / 1: 右に撃つ）")]
    float facing = -1.0f;
    [SerializeField, Tooltip("発射の間隔（秒）")]
    float interval = 2.6f;
    [SerializeField, Tooltip("発射前に砲口が光る時間（秒）")]
    float telegraph = 0.7f;
    [SerializeField, Tooltip("最初の発射までの時間（秒）")]
    float firstDelay = 1.5f;
    [SerializeField, Tooltip("弾の速さ（m/秒）")]
    float bulletSpeed = 6.5f;
    [SerializeField, Tooltip("壊れるまでに必要な攻撃回数")]
    int hp = 3;

    ActionContext@ ctx = ActionContext();
    Object@ body; Object@ barrel; Object@ muzzle;
    array<Object@>@ bullets = array<Object@>();
    array<float>@ ages = array<float>();
    array<float>@ directions = array<float>();
    float timer = 0, flash = 0;
    bool ready = false, broken = false;
    Vector4 bodyColor = Vector4(.3f, .32f, .38f, 1);

    void Start() {
        ready = ctx.Initialize();
        timer = firstDelay;
        @body = ActionFindChild(GetOwnerObject(), "Body");
        @barrel = ActionFindChild(GetOwnerObject(), "Barrel");
        @muzzle = ActionFindChild(GetOwnerObject(), "Muzzle");
        float side = facing >= 0 ? 1.0f : -1.0f;
        if (barrel !is null) { Vector3 p = barrel.GetTransform().GetTranslate(); barrel.GetTransform().SetTranslate(Vector3(Abs(p.x) * side, p.y, p.z)); }
        if (muzzle !is null) { Vector3 p = muzzle.GetTransform().GetTranslate(); muzzle.GetTransform().SetTranslate(Vector3(Abs(p.x) * side, p.y, p.z)); muzzle.SetActive(false); }
    }
    Vector3 Foot() { return GetTransform().GetWorldPosition(); }
    void Update() {
        if (!ready) return;
        ctx.Refresh(GetDeltaTime() * GetGameSpeed());
        float side = facing >= 0 ? 1.0f : -1.0f;
        if (flash > 0) flash -= ctx.dt;
        if (!broken) {
            Vector3 c = Foot() + Vector3(0, .7f, 0);
            bool inRange = Abs(ctx.playerPos.x - c.x) < 16 && Abs(ctx.playerPos.y - c.y) < 4;
            if (inRange) timer -= ctx.dt;
            if (muzzle !is null) muzzle.SetActive(timer < telegraph && inRange && Sin(ctx.clock * 30) > -.2f);
            if (timer <= 0) { Fire(side); timer = interval; }
            if (ctx.AttackHits(c, 2.0f)) {
                --hp; flash = .15f;
                ctx.Notify(hp > 0 ? TownTr("大砲にヒット！", "Hit the cannon!") : TownTr("大砲を壊した！", "Cannon destroyed!"), 1.4f);
                if (hp <= 0) Break();
            }
            if (body !is null) ActionSetColor(body, flash > 0 ? Vector4(1, .7f, .4f, 1) : bodyColor);
            if (!broken && ctx.TouchesPlayer(c, Vector3(.5f, .7f, .5f))) ctx.Hurt(c.x);
        }
        // 弾は自分で動かす（大砲が壊れた後も飛んでいる弾は消えるまで動く）
        for (int i = int(bullets.length()) - 1; i >= 0; --i) {
            Object@ b = bullets[uint(i)];
            ages[uint(i)] += ctx.dt;
            Vector3 velocity = Vector3(directions[uint(i)] * bulletSpeed, 0, 0);
            Vector3 p = b.GetTransform().GetTranslate() + velocity * ctx.dt;
            b.GetTransform().SetTranslate(p);
            bool remove = ages[uint(i)] > 5;
            if (ctx.TouchesPlayer(p, Vector3(.2f, .2f, .5f))) { ctx.Hurt(p.x - velocity.x); remove = true; }
            if (!remove && ages[uint(i)] > .15f && HitsWall(p)) remove = true;
            if (!remove && ctx.AttackHits(p, 1.6f)) { remove = true; ctx.Notify(TownTr("弾を打ち落とした！", "Shot down!"), 1.0f); }
            if (remove) { GetScene().DeleteObject(b); bullets.removeAt(uint(i)); ages.removeAt(uint(i)); directions.removeAt(uint(i)); }
        }
    }
    void Break() {
        broken = true;
        if (body !is null) body.SetActive(false);
        if (barrel !is null) barrel.SetActive(false);
        if (muzzle !is null) muzzle.SetActive(false);
    }
    bool HitsWall(const Vector3 &in p) {
        CollisionShape3D shape;
        shape.type = CollisionShapeType3D::Box;
        shape.center = p; shape.halfExtents = Vector3(.15f, .15f, .15f);
        array<CollisionHit@>@ hits = QueryCollision3D(shape, false, null);
        for (uint i = 0; i < hits.length(); ++i)
            if (hits[i].otherCollider !is null && hits[i].otherCollider.GetTag() == Tag("GroundBox") && hits[i].penetration > .01f) return true;
        return false;
    }
    void Fire(float side) {
        Object@ b = ActionGlow(GetScene(), "ActionCannonBall", "PrimitiveMesh-UVSphere", Foot() + Vector3(side * 1.15f, 1.45f, 0), Vector3(.4f, .4f, .4f), Vector4(1, .45f, .2f, 1));
        bullets.insertLast(b); ages.insertLast(0); directions.insertLast(side);
    }
}
