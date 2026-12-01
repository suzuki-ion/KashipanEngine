#include "ActionCommon.as"

// ---------------------------------------------------------------------------
// スイッチ：踏む／攻撃する × 押している間だけ／一度で固定／時間制限
// 見分けやすいように、踏むスイッチは床の板（橙）、攻撃するスイッチは柱の上の宝石（青）。
// 固定式は点灯したまま、時間制限式は残り時間が減るほど速く点滅する。
// ---------------------------------------------------------------------------
enum ActionSwitchTrigger { Step, Hit }
enum ActionSwitchMode { Hold, Latch, Timed }

class ActionSwitch {
    Object@ base; Object@ top;
    string channel;
    ActionSwitchTrigger trigger;
    ActionSwitchMode mode;
    float duration = 6;
    float timer = 0;
    bool on = false;
    bool pressed = false;
    Vector3 position;
    array<ActionBox@>@ boxes;   // 踏むスイッチは箱を載せても押される

    void Initialize(Scene@ scene, const Vector3 &in floor, const string &in signal, ActionSwitchTrigger t, ActionSwitchMode m, float seconds = 6) {
        channel = signal; trigger = t; mode = m; duration = seconds; position = floor;
        if (trigger == ActionSwitchTrigger::Step) {
            @base = ActionGlow(scene, "ActionStepSwitchBase", "PrimitiveMesh-Box", floor + Vector3(0, .04f, 0), Vector3(1.3f, .08f, 1.2f), Vector4(.25f, .2f, .15f, 1));
            @top = ActionGlow(scene, "ActionStepSwitch", "PrimitiveMesh-Box", floor + Vector3(0, .14f, 0), Vector3(1.0f, .14f, .9f), Vector4(1, .55f, .15f, 1));
        } else {
            @base = TownMesh(scene, "ActionHitSwitchPost", "PrimitiveMesh-Box", floor + Vector3(0, .6f, .3f), Vector3(.3f, 1.2f, .3f), Vector4(.35f, .4f, .45f, 1));
            @top = ActionGlow(scene, "ActionHitSwitch", "PrimitiveMesh-UVSphere", floor + Vector3(0, 1.45f, .3f), Vector3(.55f, .55f, .55f), Vector4(.2f, .5f, 1, 1));
        }
    }
    void Update(ActionContext@ ctx) {
        bool wasOn = on;
        if (trigger == ActionSwitchTrigger::Step) {
            pressed = ctx.StandsOn(position + Vector3(0, .1f, 0), Vector3(.65f, .1f, .6f)) || (Abs(ctx.playerPos.x - position.x) < .8f && Abs(ctx.PlayerFeet() - position.y) < .3f);
            if (boxes !is null) for (uint i = 0; i < boxes.length(); ++i) if (boxes[i].RestsAt(position, .8f)) pressed = true;
            if (mode == ActionSwitchMode::Hold) on = pressed;
            else if (pressed) { on = true; timer = duration; }
        } else {
            if (ctx.AttackHits(position + Vector3(0, 1.0f, 0), 2.1f)) {
                if (mode == ActionSwitchMode::Hold) on = !on;
                else { on = true; timer = duration; }
            }
        }
        if (mode == ActionSwitchMode::Timed && on && !(trigger == ActionSwitchTrigger::Step && pressed)) {
            timer -= ctx.dt;
            if (timer <= 0) on = false;
        }
        if (on != wasOn) ctx.Notify(on ? TownTr("スイッチが入った！", "Switch on!") : TownTr("スイッチが切れた", "Switch off"), 1.5f);
        ctx.signals.Set(channel, on);
        // 見た目：押されると沈む／光る。時間制限式は残りが少ないほど速く点滅する
        bool blink = true;
        if (mode == ActionSwitchMode::Timed && on) blink = Sin(ctx.clock * (6 + (1 - timer / duration) * 22)) > -0.3f;
        Vector4 offColor = trigger == ActionSwitchTrigger::Step ? Vector4(1, .55f, .15f, 1) : Vector4(.2f, .5f, 1, 1);
        Vector4 onColor = mode == ActionSwitchMode::Latch ? Vector4(.4f, 1, .45f, 1) : Vector4(1, 1, .55f, 1);
        ActionSetColor(top, on && blink ? onColor : offColor * (on ? .5f : 1.0f));
        if (trigger == ActionSwitchTrigger::Step) top.GetTransform().SetTranslate(position + Vector3(0, on || pressed ? .06f : .14f, 0));
    }
}

// ---------------------------------------------------------------------------
// 箱：押して運ぶ・持って運ぶ。上に乗れる（GroundBox）。重さはシーソーに使う。
// ---------------------------------------------------------------------------
class ActionBox {
    Object@ obj;
    Vector3 spawn;
    Vector3 position;
    float velocityY = 0;
    bool carried = false;
    bool grounded = false;
    float weight = 3;
    float half = .5f;
    float pushSpeed = 3.2f;

    void Initialize(Scene@ scene, const Vector3 &in pos) {
        spawn = pos; position = pos;
        @obj = ActionBlock(scene, "ActionBox", pos, Vector3(1, 1, 1), Vector4(.75f, .52f, .3f, 1), true);
        // 木箱らしく見えるよう、前面に帯を付ける
        Object@ band = TownMesh(scene, "ActionBoxBand", "PrimitiveMesh-Box", Vector3(0, 0, -.51f), Vector3(1.02f, .18f, .02f), Vector4(.45f, .28f, .14f, 1));
        band.GetTransform().SetParentObject(obj);
    }
    void SetCollider(bool active) {
        BoxCollider@ box;
        if (obj.GetComponent(@box)) box.SetActive(active);
    }
    bool Blocked(const Vector3 &in center) {
        CollisionShape3D shape;
        shape.type = CollisionShapeType3D::Box;
        shape.center = center;
        shape.halfExtents = Vector3(half - .02f, half - .02f, .45f);
        array<CollisionHit@>@ hits = QueryCollision3D(shape, false, obj);
        for (uint i = 0; i < hits.length(); ++i) {
            if (hits[i].otherCollider is null || hits[i].otherObject is null) continue;
            if (hits[i].otherCollider.GetTag() == Tag("GroundBox") && hits[i].penetration > .002f) return true;
        }
        return false;
    }
    // 箱の底がある点の上に載っているか（踏むスイッチ用）
    bool RestsAt(const Vector3 &in floor, float width) {
        return !carried && Abs(position.x - floor.x) < width && Abs(position.y - half - floor.y) < .35f;
    }
    void Update(ActionContext@ ctx) {
        if (carried) {
            position = ctx.playerPos + Vector3(0, ctx.crouching ? 1.0f : 1.55f, 0);
            obj.GetTransform().SetTranslate(position);
            if (ctx.ConsumeInteract()) Drop(ctx);
            return;
        }
        // 持ち上げ：近くで操作ボタン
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
        // 傾いたシーソーや動く床にめり込んだら、上へ押し出す
        if (Blocked(position)) {
            for (int k = 1; k <= 12; ++k) {
                Vector3 up = position + Vector3(0, .05f * float(k), 0);
                if (!Blocked(up)) { position = up; velocityY = 0; break; }
            }
        }
        // 落下と着地
        velocityY -= 30 * ctx.dt;
        if (velocityY < -20) velocityY = -20;
        Vector3 next = position + Vector3(0, velocityY * ctx.dt, 0);
        if (Blocked(next)) {
            // 少しずつ下げて接地位置を探す
            float low = 0, high = 1;
            for (uint i = 0; i < 6; ++i) { float mid = (low + high) * .5f; if (Blocked(position + Vector3(0, velocityY * ctx.dt * mid, 0))) high = mid; else low = mid; }
            position = position + Vector3(0, velocityY * ctx.dt * low, 0);
            velocityY = 0; grounded = true;
        } else {
            position = next; grounded = false;
        }
        if (position.y < -8) { position = spawn; velocityY = 0; ctx.Notify(TownTr("箱が元の場所に戻った", "The box returned to its spot"), 1.5f); }
        obj.GetTransform().SetTranslate(position);
    }
    void Drop(ActionContext@ ctx) {
        // 正面の足元に置く。塞がっていれば頭上で手放す
        array<Vector3> candidates = { ctx.playerPos + Vector3(ctx.facing * 1.15f, -.45f, 0), ctx.playerPos + Vector3(ctx.facing * 1.15f, .6f, 0), ctx.playerPos + Vector3(0, 1.6f, 0) };
        for (uint i = 0; i < candidates.length(); ++i) {
            if (Blocked(candidates[i])) continue;
            position = candidates[i]; carried = false; velocityY = 0; SetCollider(true); ctx.SetCarrying(false);
            obj.GetTransform().SetTranslate(position);
            return;
        }
        ctx.Notify(TownTr("ここには置けない", "No room to place it"), 1.2f);
    }
}

// ---------------------------------------------------------------------------
// トゲ：触れるとダメージ。暗い場所では光が当たるまで見えない。
// ---------------------------------------------------------------------------
class ActionSpikes {
    array<Object@>@ cones = array<Object@>();
    Object@ plate;
    Vector3 center; Vector3 half;
    bool hiddenInDark = false;
    bool visible = true;
    void Initialize(Scene@ scene, const Vector3 &in floorLeft, int count, bool dark = false) {
        hiddenInDark = dark;
        float width = float(count) * .5f;
        center = floorLeft + Vector3(width * .5f, .3f, 0); half = Vector3(width * .5f - .05f, .3f, .5f);
        @plate = TownMesh(scene, "ActionSpikePlate", "PrimitiveMesh-Box", floorLeft + Vector3(width * .5f, .05f, 0), Vector3(width, .1f, 1.2f), Vector4(.25f, .22f, .22f, 1));
        for (int i = 0; i < count; ++i) {
            Object@ cone = TownMesh(scene, "ActionSpike", "PrimitiveMesh-Cone", floorLeft + Vector3(.25f + float(i) * .5f, .3f, 0), Vector3(.38f, .5f, .38f), Vector4(.85f, .2f, .2f, 1));
            cones.insertLast(cone);
        }
    }
    void Update(ActionContext@ ctx) {
        if (hiddenInDark) {
            bool lit = ActionIsLit(ctx, center, .6f);
            if (lit != visible) { visible = lit; plate.SetActive(lit); for (uint i = 0; i < cones.length(); ++i) cones[i].SetActive(lit); }
        }
        if (ctx.TouchesPlayer(center, half)) ctx.Hurt(center.x);
    }
}

// ---------------------------------------------------------------------------
// 大砲：敵として置かれる固定砲台。撃つ前に砲口が光る（予兆）。
// 動く床の子にすると一緒に動く。弾は胸の高さを飛ぶので、しゃがむとかわせる。攻撃3回で壊れる。
// ---------------------------------------------------------------------------
class ActionBullet {
    Object@ obj; Vector3 velocity; float age = 0;
}
class ActionCannon {
    Object@ root; Object@ barrel; Object@ muzzleGlow;
    float facing = -1;
    float interval = 2.6f, telegraph = .7f, timer = 1.5f;
    float bulletSpeed = 6.5f;
    int hp = 3;
    float flash = 0;
    array<ActionBullet@>@ bullets = array<ActionBullet@>();
    Scene@ scene;

    Object@ body;
    // 根元は見た目を持たない空オブジェクト（足元）。子の部品は根元のスケールの影響を受けない。
    void Initialize(Scene@ owner, const Vector3 &in floor, float direction, Object@ parent = null) {
        @scene = owner; facing = direction;
        @root = scene.CreateObject("ActionCannon");
        root.GetTransform().SetTranslate(floor);
        @body = TownMesh(scene, "ActionCannonBody", "PrimitiveMesh-Box", Vector3(0, .7f, 0), Vector3(1.0f, 1.4f, 1.0f), Vector4(.3f, .32f, .38f, 1));
        body.GetTransform().SetParentObject(root);
        // 砲身は胸の高さ（足元から1.45）。しゃがんだプレイヤー（高さ1）の頭上を弾が通る
        @barrel = TownMesh(scene, "ActionCannonBarrel", "PrimitiveMesh-Box", Vector3(facing * .6f, 1.45f, 0), Vector3(.9f, .36f, .36f), Vector4(.18f, .19f, .23f, 1));
        barrel.GetTransform().SetParentObject(root);
        @muzzleGlow = ActionGlow(scene, "ActionCannonMuzzle", "PrimitiveMesh-UVSphere", Vector3(facing * 1.05f, 1.45f, -.05f), Vector3(.34f, .34f, .34f), Vector4(1, .35f, .1f, 1));
        muzzleGlow.GetTransform().SetParentObject(root);
        muzzleGlow.SetActive(false);
        if (parent !is null) {
            // 動く床の子にして一緒に動かす。親のスケールは根元で打ち消す
            Vector3 p = parent.GetTransform().GetWorldPosition();
            Vector3 s = parent.GetTransform().GetScale();
            root.GetTransform().SetParentObject(parent);
            Vector3 local = floor - p;
            root.GetTransform().SetTranslate(Vector3(local.x / s.x, local.y / s.y, local.z / s.z));
            root.GetTransform().SetScale(Vector3(1.0f / s.x, 1.0f / s.y, 1.0f / s.z));
        }
    }
    Vector3 Muzzle() { return root.GetTransform().GetWorldPosition() + Vector3(facing * 1.15f, 1.45f, 0); }
    void Update(ActionContext@ ctx) {
        if (flash > 0) flash -= ctx.dt;
        if (hp > 0) {
            Vector3 c = root.GetTransform().GetWorldPosition() + Vector3(0, .7f, 0);
            float dx = ctx.playerPos.x - c.x;
            bool inRange = Abs(dx) < 16 && Abs(ctx.playerPos.y - c.y) < 4;
            if (inRange) timer -= ctx.dt;
            muzzleGlow.SetActive(timer < telegraph && inRange && Sin(ctx.clock * 30) > -.2f);
            if (timer <= 0) { Fire(); timer = interval; }
            if (ctx.AttackHits(c, 2.0f)) {
                --hp; flash = .15f;
                ctx.Notify(hp > 0 ? TownTr("大砲にヒット！", "Hit the cannon!") : TownTr("大砲を壊した！", "Cannon destroyed!"), 1.4f);
                if (hp <= 0) { root.SetActive(false); }
            }
            ActionSetColor(body, flash > 0 ? Vector4(1, .7f, .4f, 1) : Vector4(.3f, .32f, .38f, 1));
            if (ctx.TouchesPlayer(c, Vector3(.5f, .7f, .5f))) ctx.Hurt(c.x);
        }
        for (int i = int(bullets.length()) - 1; i >= 0; --i) {
            ActionBullet@ b = bullets[uint(i)];
            b.age += ctx.dt;
            Vector3 p = b.obj.GetTransform().GetTranslate() + b.velocity * ctx.dt;
            b.obj.GetTransform().SetTranslate(p);
            bool remove = b.age > 5;
            if (ctx.TouchesPlayer(p, Vector3(.2f, .2f, .5f))) { ctx.Hurt(p.x - b.velocity.x); remove = true; }
            if (!remove && b.age > .15f && HitsWall(p)) remove = true;
            if (!remove && ctx.AttackHits(p, 1.6f)) { remove = true; ctx.Notify(TownTr("弾を打ち落とした！", "Shot down!"), 1.0f); }
            if (remove) { scene.DeleteObject(b.obj); bullets.removeAt(uint(i)); }
        }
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
    void Fire() {
        ActionBullet@ b = ActionBullet();
        @b.obj = ActionGlow(scene, "ActionCannonBall", "PrimitiveMesh-UVSphere", Muzzle(), Vector3(.4f, .4f, .4f), Vector4(1, .45f, .2f, 1));
        b.velocity = Vector3(facing * bulletSpeed, 0, 0);
        bullets.insertLast(b);
    }
}

// ---------------------------------------------------------------------------
// 浮遊する敵：一定の区間を行き来する。踏むと高く跳ねられる（踏み台）。横から触れるとダメージ。
// ---------------------------------------------------------------------------
class ActionFloater {
    Object@ body; Object@ wingL; Object@ wingR; Object@ eye;
    Vector3 a; Vector3 b;
    float period = 4;
    float phase = 0;
    float squash = 0;
    Vector3 position;
    void Initialize(Scene@ scene, const Vector3 &in from, const Vector3 &in to, float seconds) {
        a = from; b = to; period = seconds; position = from;
        @body = TownMesh(scene, "ActionFloater", "PrimitiveMesh-UVSphere", from, Vector3(1.1f, .9f, 1.1f), Vector4(.55f, .35f, .85f, 1));
        @wingL = TownMesh(scene, "ActionFloaterWing", "PrimitiveMesh-Box", Vector3(-.7f, .15f, 0), Vector3(.55f, .12f, .5f), Vector4(.85f, .8f, 1, 1));
        @wingR = TownMesh(scene, "ActionFloaterWing", "PrimitiveMesh-Box", Vector3(.7f, .15f, 0), Vector3(.55f, .12f, .5f), Vector4(.85f, .8f, 1, 1));
        @eye = ActionGlow(scene, "ActionFloaterEye", "PrimitiveMesh-UVSphere", Vector3(0, .1f, -.45f), Vector3(.35f, .35f, .1f), Vector4(1, .95f, .5f, 1));
        wingL.GetTransform().SetParentObject(body); wingR.GetTransform().SetParentObject(body); eye.GetTransform().SetParentObject(body);
    }
    void Update(ActionContext@ ctx) {
        phase += ctx.dt;
        float t = .5f - .5f * Cos(phase / period * 6.2831853f);
        position = a + (b - a) * t;
        if (squash > 0) squash -= ctx.dt;
        float s = squash > 0 ? 1 - squash * 1.5f : 1.0f;
        body.GetTransform().SetTranslate(position);
        body.GetTransform().SetScale(Vector3(1.1f + (1 - s) * .5f, .9f * s, 1.1f));
        float flap = Sin(ctx.clock * 14) * .35f;
        wingL.GetTransform().SetRotate(Vector3(0, 0, flap)); wingR.GetTransform().SetRotate(Vector3(0, 0, -flap));
        // 踏みつけ：上から落ちてきたら跳ね返す（倒れない）
        float dx = ctx.playerPos.x - position.x;
        float feet = ctx.PlayerFeet();
        if (Abs(dx) < .95f && feet > position.y && feet < position.y + .75f && ctx.velocityY <= 0) {
            ctx.Launch(1.3f); squash = .25f;
            return;
        }
        if (ctx.TouchesPlayer(position, Vector3(.5f, .4f, .5f))) ctx.Hurt(position.x);
    }
}

// ---------------------------------------------------------------------------
// 奥から出てくる壁（足場）：信号がオンになると奥(Z+)から手前(Z=0)へせり出す。
// 手前に出るまではプレイヤーと同じ奥行きに無いので、ぶつからない。
// ---------------------------------------------------------------------------
class ActionPopWall {
    Object@ obj; Object@ marker;
    string channel;
    Vector3 front;
    float depth = 6;
    float progress = 0;
    bool invert = false;   // trueなら信号オンで奥へ引っ込む
    void Initialize(Scene@ scene, const Vector3 &in center, const Vector3 &in scale, const string &in signal, bool inverted = false) {
        channel = signal; front = center; invert = inverted;
        progress = invert ? 1 : 0;
        @obj = ActionBlock(scene, "ActionPopWall", center + Vector3(0, 0, depth * (1 - progress)), scale, Vector4(.45f, .75f, .9f, 1), true);
        // 出てくる場所を手前にうっすら示す（足元の目印）
        @marker = ActionGlow(scene, "ActionPopWallMarker", "PrimitiveMesh-Box", Vector3(center.x, center.y - scale.y * .5f + .02f, -.4f), Vector3(scale.x, .04f, .12f), Vector4(.3f, .6f, .8f, 1));
    }
    void Update(ActionContext@ ctx) {
        bool extended = ctx.signals.Get(channel) != invert;
        progress = Clamp(progress + (extended ? 1 : -1) * ctx.dt * 2.2f, 0, 1);
        float eased = progress * progress * (3 - 2 * progress);
        obj.GetTransform().SetTranslate(front + Vector3(0, 0, depth * (1 - eased)));
        ActionSetColor(marker, extended ? Vector4(.5f, 1, 1, 1) : Vector4(.25f, .45f, .6f, 1));
    }
}

// ---------------------------------------------------------------------------
// シーソー：左右に載っている重さの差で傾く。プレイヤー（重さ1）だけでは少し傾くだけで、
// 箱（重さ3）を片側に載せると大きく傾き、反対側が持ち上がって高い足場になる。
// ---------------------------------------------------------------------------
class ActionSeesaw {
    Object@ plank; Object@ pivot;
    Vector3 center;
    float halfLength = 3.5f;
    float angle = 0;
    float maxAngle = .4f;
    array<ActionBox@>@ boxes;
    void Initialize(Scene@ scene, const Vector3 &in pivotTop) {
        center = pivotTop;
        @pivot = TownMesh(scene, "ActionSeesawPivot", "PrimitiveMesh-Cone", pivotTop + Vector3(0, -.55f, 0), Vector3(1.1f, 1.1f, 1.1f), Vector4(.4f, .35f, .3f, 1));
        @plank = ActionBlock(scene, "ActionSeesawPlank", pivotTop, Vector3(halfLength * 2, .3f, 1.6f), Vector4(.7f, .5f, .28f, 1), true);
    }
    float SurfaceY(float x) {
        return center.y + Sin(angle) * (x - center.x) / Max(Cos(angle), .2f) + .15f;
    }
    void Update(ActionContext@ ctx) {
        float torque = 0;
        float px = ctx.playerPos.x - center.x;
        if (Abs(px) < halfLength && Abs(ctx.PlayerFeet() - SurfaceY(ctx.playerPos.x)) < .45f && ctx.velocityY <= .5f) torque += px * 1;
        if (boxes !is null) for (uint i = 0; i < boxes.length(); ++i) {
            ActionBox@ box = boxes[i];
            float bx = box.position.x - center.x;
            if (!box.carried && Abs(bx) < halfLength && Abs((box.position.y - box.half) - SurfaceY(box.position.x)) < .5f) torque += bx * box.weight;
        }
        // 右が重いと右が下がる（Z回転は反時計回りが正）
        float target = Clamp(-torque * .05f, -maxAngle, maxAngle);
        angle = Easing::Lerp(angle, target, Clamp(ctx.dt * 3, 0, 1));
        plank.GetTransform().SetRotate(Vector3(0, 0, angle));
    }
}

// ---------------------------------------------------------------------------
// 動く床：2点間を往復する。親子関係でつなぐと、親の動きに子の動きが重なって複雑な軌道になる。
// 信号名を指定すると、その信号がオンの間だけ動く。
// ---------------------------------------------------------------------------
class ActionMover {
    Object@ obj;
    Vector3 a; Vector3 b;   // 親がいる場合は親からの相対位置
    float period = 4;
    float phase = 0;
    string channel;
    void Initialize(Scene@ scene, const Vector3 &in from, const Vector3 &in to, const Vector3 &in scale, float seconds, Object@ parent = null, const string &in signal = "") {
        a = from; b = to; period = seconds; channel = signal;
        @obj = ActionBlock(scene, "ActionMover", from, scale, Vector4(.55f, .8f, .55f, 1), true);
        if (parent !is null) {
            obj.GetTransform().SetParentObject(parent);
            // 親のスケールを打ち消して、見た目の大きさを保つ
            Vector3 s = parent.GetTransform().GetScale();
            a = Vector3(from.x / s.x, from.y / s.y, 0); b = Vector3(to.x / s.x, to.y / s.y, 0);
            obj.GetTransform().SetScale(Vector3(scale.x / s.x, scale.y / s.y, scale.z / s.z));
            obj.GetTransform().SetTranslate(a);
        }
    }
    void Update(ActionContext@ ctx) {
        if (channel != "" && !ctx.signals.Get(channel)) { ActionSetColor(obj, Vector4(.4f, .5f, .4f, 1)); return; }
        ActionSetColor(obj, Vector4(.55f, .8f, .55f, 1));
        phase += ctx.dt;
        float t = .5f - .5f * Cos(phase / period * 6.2831853f);
        obj.GetTransform().SetTranslate(a + (b - a) * t);
    }
}

// ---------------------------------------------------------------------------
// 街灯：触れると灯る。ステージのクリア条件（一定数灯すとゴールが開く）。灯すと周囲が光の範囲になる。
// ---------------------------------------------------------------------------
class ActionStreetlight {
    Object@ pole; Object@ lamp; Object@ zone; Light@ light;
    Vector3 base;
    bool lit = false;
    float pulse = 0;
    void Initialize(Scene@ scene, const Vector3 &in floor) {
        base = floor;
        @pole = TownMesh(scene, "ActionStreetlightPole", "PrimitiveMesh-Box", floor + Vector3(0, 1.3f, .6f), Vector3(.16f, 2.6f, .16f), Vector4(.2f, .22f, .26f, 1));
        @lamp = ActionGlow(scene, "ActionStreetlightLamp", "PrimitiveMesh-UVSphere", floor + Vector3(0, 2.75f, .6f), Vector3(.55f, .55f, .55f), Vector4(.25f, .25f, .3f, 1));
        @light = TownLight(scene, floor + Vector3(0, 2.6f, -.6f), Vector4(1, .82f, .5f, 1), 0, "ActionStreetlightLight");
        light.SetRadius(7); light.SetCastShadows(false);
        @zone = ExpeditionLightZone(scene, floor + Vector3(0, 1.2f, 0), 3.2f);
        zone.SetActive(false);
    }
    bool Update(ActionContext@ ctx) {
        if (!lit) {
            ActionSetColor(lamp, Vector4(.25f, .25f, .3f, 1) + Vector4(.15f, .15f, .1f, 0) * (Sin(ctx.clock * 3) * .5f + .5f));
            if (ctx.Near(base + Vector3(0, 1, 0), 1.3f)) { Ignite(); return true; }
            return false;
        }
        if (pulse > 0) pulse -= ctx.dt;
        light.SetIntensity(6 + (pulse > 0 ? pulse * 25 : 0));
        return false;
    }
    void Ignite() {
        lit = true; pulse = .6f;
        ActionSetColor(lamp, Vector4(1, .9f, .55f, 1));
        zone.SetActive(true);
    }
}

// ---------------------------------------------------------------------------
// ランタン：持つと周囲を照らす（暗い場所でギミックや足場の見えない部分が見える）。
// 持っている間は手がふさがるので、箱は持てず攻撃・ダッシュもできない。Eで置ける。
// 照らす半径は街の街灯の数で大きくなる。
// ---------------------------------------------------------------------------
class ActionLantern {
    Object@ obj; Light@ light; Object@ lightObject;
    Vector3 position; Vector3 spawn;
    bool carried = false;
    float radius = 3.5f;
    void Initialize(Scene@ scene, const Vector3 &in floor, float lightRadius) {
        spawn = floor + Vector3(0, .45f, 0); position = spawn; radius = lightRadius;
        @obj = ActionGlow(scene, "ActionLantern", "PrimitiveMesh-UVSphere", position, Vector3(.5f, .6f, .5f), Vector4(1, .85f, .45f, 1));
        @light = TownLight(scene, position + Vector3(0, .3f, -.8f), Vector4(1, .8f, .5f, 1), 4, "ActionLanternLight");
        light.SetRadius(radius * 1.5f + 1); light.SetDecay(1.5f); light.SetCastShadows(false);
        array<Object@>@ found = scene.GetObjects("ActionLanternLight");
        if (found.length() > 0) @lightObject = found[found.length() - 1];
    }
    void Update(ActionContext@ ctx) {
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
        ctx.lanternRadius = carried ? radius : 0;
        obj.GetTransform().SetTranslate(position);
        obj.GetTransform().SetScale(Vector3(.5f, .6f, .5f) * (1 + Sin(ctx.clock * 5) * .04f));
        if (lightObject !is null) lightObject.GetTransform().SetTranslate(position + Vector3(0, .3f, -.8f));
    }
}
