// プレイヤーの接地状態（Airborne/Grounded/Sliding）
enum PlayerGroundState {
    Airborne, // 空中（猶予時間を含めて地面と接触していない）
    Grounded, // 平坦〜緩やかな地面に接地している
    Sliding   // 急斜面に接地していて滑り落ちる
}

// プレイヤーの接地状態遷移、移動、ジャンプ、ダッシュ、しゃがみ、速度適用を担当する
// 設定値（moveSpeed 等）は Player 側の [SerializeField] をそのまま参照する
//
// 速度は役割ごとに3つのベクトルへ集約している:
//   - velocity:        自機自身の運動速度（横移動・重力・ジャンプ・ノックバック・ダッシュ）
//   - surfaceVelocity: 床由来の速度（接地中は毎フレーム実測値へ更新され、離床した瞬間の
//                       値がそのまま慣性としてairborne中も使われ続ける）
//   - slideVelocity:   急斜面を滑り落ちる速度
class PlayerMovement {
    Player@ owner;
    PlayerBody@ body;

    PlayerGroundState state = PlayerGroundState::Airborne;
    bool wasGrounded = false;           // 直前フレームが接地状態だったか（着地検出用）
    bool hasGroundContact = false;      // このフレームで実際に地面と接触したか（生の値）
    bool isOnSteepSlopeContact = false; // 直近の地面接触が急斜面だったか
    float airborneTime = 1000.0f;       // 最後に地面と接触してからの経過時間（秒）
    Vector3 groundHitNormal = Vector3(0.0f, 0.0f, 0.0f);
    Vector3 rawGroundDelta = Vector3(0.0f, 0.0f, 0.0f);

    Vector3 velocity = Vector3(0.0f, 0.0f, 0.0f);
    Vector3 surfaceVelocity = Vector3(0.0f, 0.0f, 0.0f);
    Vector3 slideVelocity = Vector3(0.0f, 0.0f, 0.0f);

    bool isJumping = false;
    bool wasJumping = false;

    // --- ダッシュ（回避） ---
    float dashTimer = 0.0f;         // 残りダッシュ時間。0より大きい間は無敵
    float dashCooldownTimer = 0.0f;
    float dashDirection = 1.0f;
    bool airDashUsed = false;       // 空中ダッシュは着地まで1回だけ

    // --- しゃがみ・超ジャンプ・空中ジャンプ ---
    float crouchChargeTime = 0.0f;  // しゃがんで静止している時間（超ジャンプのため）
    bool airJumpUsed = false;
    bool superJumpReady = false;

    Tag groundColliderTag = Tag("GroundBox");
    Tag audioSourcePlayerLandingTag = Tag("PlayerLanding");
    Tag particleSystemPlayerLandingTag = Tag("PlayerLanding");

    PlayerMovement(Player@ inOwner, PlayerBody@ inBody) {
        @owner = inOwner;
        @body = inBody;
    }

    bool IsGrounded() const {
        return state != PlayerGroundState::Airborne;
    }

    bool IsDashing() const {
        return dashTimer > 0.0f;
    }

    bool IsCrouching() const {
        return body.crouching;
    }

    // 接地の猶予判定・状態遷移・床速度の実測・着地演出をまとめて行う
    void UpdateGroundState(float dt) {
        ProbeGround();
        // 坂道や動く床の上では、押し戻しの結果次のフレームで一瞬だけ接触が途切れることがある。
        // 「最後に接触してからの経過時間」が猶予時間以内であれば接地扱いとして安定させる
        if (hasGroundContact) {
            airborneTime = 0.0f;
        } else {
            airborneTime += dt;
        }

        if (hasGroundContact && dt > 0.0f) {
            surfaceVelocity = rawGroundDelta.LengthSquared()<=4 ? rawGroundDelta / dt : Vector3();
        }

        const bool grounded = (airborneTime <= owner.groundedGraceTime);
        const PlayerGroundState newState = !grounded
            ? PlayerGroundState::Airborne
            : (isOnSteepSlopeContact ? PlayerGroundState::Sliding : PlayerGroundState::Grounded);

        if (grounded && !wasGrounded && velocity.y <= 0.0f) {
            PlayLandingFeedback();
        }
        if (grounded) {
            airDashUsed = false;
            airJumpUsed = false;
        }

        state = newState;
        wasGrounded = grounded;
    }

    void PlayLandingFeedback() {
        array<AudioSource@>@ audioSources;
        if (GetComponents(@audioSources)) {
            for (uint i = 0; i < audioSources.length(); i++) {
                if (audioSources[i].GetTag() == audioSourcePlayerLandingTag) {
                    audioSources[i].Play();
                }
            }
        }
        array<ParticleSystem3D@>@ particleSystems;
        if (GetComponents(@particleSystems)) {
            for (uint i = 0; i < particleSystems.length(); i++) {
               if (particleSystems[i].GetTag() == particleSystemPlayerLandingTag) {
                    particleSystems[i].Play();
                }
            }
        }
    }

    // しゃがみの開始・解除。下入力中かつ接地中にしゃがみ、頭上が空いていれば立ち上がる。
    // しゃがんで静止し続けると超ジャンプの溜めが完了する（解放済みの場合のみ）。
    void UpdateCrouch(float dt, bool crouchHeld, float moveDirection) {
        bool want = crouchHeld && IsGrounded() && !IsDashing();
        if (want && !body.crouching) body.Apply(true);
        else if (!want && body.crouching && body.CanStand()) body.Apply(false);

        if (body.crouching && IsGrounded() && Abs(moveDirection) < 0.01f && owner.SuperJumpUnlocked()) {
            crouchChargeTime += dt;
        } else {
            crouchChargeTime = 0.0f;
        }
        superJumpReady = crouchChargeTime >= owner.superJumpChargeTime;
    }

    // ダッシュ入力の受付と、ダッシュ中の速度維持。空中では着地まで1回だけ使える。
    void UpdateDash(float dt, bool dashTriggered, float moveDirection, float facing) {
        if (dashCooldownTimer > 0.0f) dashCooldownTimer -= dt;
        if (dashTimer > 0.0f) {
            dashTimer -= dt;
            velocity.x = dashDirection * owner.dashSpeed;
            velocity.y = 0.0f;
            if (dashTimer <= 0.0f) {
                // ダッシュ後は通常の最高速度へ戻す（勢いは少しだけ残す）
                velocity.x = dashDirection * owner.maxVelocity.x * 0.75f;
            }
            return;
        }
        if (!dashTriggered || dashCooldownTimer > 0.0f || owner.IsCarrying()) return;
        if (!IsGrounded()) {
            if (airDashUsed) return;
            airDashUsed = true;
        }
        if (body.crouching && !body.CanStand()) return;
        body.Apply(false);
        dashDirection = Abs(moveDirection) > 0.01f ? (moveDirection < 0.0f ? -1.0f : 1.0f) : facing;
        dashTimer = owner.dashDuration;
        dashCooldownTimer = owner.dashCooldown;
        slideVelocity = Vector3(0.0f, 0.0f, 0.0f);
        velocity.x = dashDirection * owner.dashSpeed;
        velocity.y = 0.0f;
    }

    void LateralMovement(float moveDirection) {
        if (IsDashing()) return;
        // 移動時の法線方向を計算する
        Vector3 targetNormal;
        if (IsGrounded()) {
            Vector3 tangent(groundHitNormal.y, -groundHitNormal.x, 0.0f);
            targetNormal = tangent.Normalize();
        } else {
            targetNormal = Vector3(1.0f, 0.0f, 0.0f);
        }
        float limit = body.crouching ? owner.maxVelocity.x * owner.crouchSpeedRate : owner.maxVelocity.x;
        if (owner.IsCarrying()) limit *= owner.carrySpeedRate;

        if ((moveDirection != 0.0f) && (velocity.x * moveDirection < limit)) {
            velocity += targetNormal * owner.moveSpeed * moveDirection;
        } else {
            velocity.x = Easing::Lerp(velocity.x, 0.0f, owner.lateralDeceleration);
            if (IsGrounded() && !isJumping && !wasJumping) {
                velocity.y = Easing::Lerp(velocity.y, 0.0f, owner.lateralDeceleration);
            }
        }
        if (Abs(velocity.x) > limit && Abs(velocity.x) <= owner.maxVelocity.x + 0.01f) {
            velocity.x = Easing::Lerp(velocity.x, Sign(velocity.x) * limit, 0.3f);
        }
    }

    void UpdateSlideVelocity(float dt, float moveDirection) {
        if (state == PlayerGroundState::Sliding && !isJumping) {
            // 重力を斜面へ投影した方向（必ず「下り」方向になる）へ加速する
            Vector3 gravityDir(0.0f, -1.0f, 0.0f);
            Vector3 downhill = gravityDir - groundHitNormal * gravityDir.Dot(groundHitNormal);
            downhill.z = 0.0f;
            if (downhill.LengthSquared() > 0.0001f) {
                float steepness = downhill.Length();
                float acceleration = owner.slideAcceleration + steepness * owner.slideAngleAcceleration;
                slideVelocity += downhill.Normalize() * acceleration * dt * 60.0f;
                if (slideVelocity.Length() > owner.maxSlideSpeed) {
                    slideVelocity = slideVelocity.Normalize() * owner.maxSlideSpeed;
                }
            }
        } else if (state == PlayerGroundState::Grounded ||
                  (moveDirection < 0.0f && slideVelocity.x > 0.0f) ||
                  (moveDirection > 0.0f && slideVelocity.x < 0.0f)) {
            slideVelocity = Math::Lerp(slideVelocity, Vector3(0.0f, 0.0f, 0.0f), owner.lateralDeceleration);
        }
    }

    // isCollidingWithEnemy/enemyHitNormal は PlayerCombat が同フレームで検知した敵接触情報
    void UpdateVerticalMotion(float dt, bool isCollidingWithEnemy, const Vector3 &in enemyHitNormal, bool forceEnemyBounce) {
        bool bouncedOnEnemy = isCollidingWithEnemy &&
            (enemyHitNormal.y > owner.enemyCollisionThreshold || forceEnemyBounce);
        if (bouncedOnEnemy) {
            isJumping = true;
            velocity.y = owner.jumpPower;
            airborneTime = owner.groundedGraceTime + 1.0f;
            state = PlayerGroundState::Airborne;
            airJumpUsed = false;
            airDashUsed = false;
        }

        // ダッシュ中は重力を止めて水平に突進する
        if (!(hasGroundContact || isCollidingWithEnemy) && !IsDashing()) {
            velocity.y -= owner.gravity * dt * 60.0f;
        }
        bool jumpPressed = isJumping && !wasJumping;
        if (!bouncedOnEnemy && jumpPressed && !IsDashing()) {
            if (IsGrounded() || isCollidingWithEnemy) {
                // しゃがみ中は立ち上がれる場所でだけ跳べる（低い隙間の中では跳ばない）
                if (!body.crouching || body.CanStand()) {
                    float power = owner.jumpPower;
                    if (superJumpReady) power *= owner.superJumpMultiplier;
                    body.Apply(false);
                    velocity.y = power;
                    airborneTime = owner.groundedGraceTime + 1.0f;
                    state = PlayerGroundState::Airborne;
                    crouchChargeTime = 0.0f;
                    superJumpReady = false;
                }
            } else if (owner.AirJumpUnlocked() && !airJumpUsed) {
                // 空中ジャンプ：着地まで1回
                airJumpUsed = true;
                velocity.y = owner.jumpPower * owner.airJumpMultiplier;
            }
        }
        wasJumping = isJumping;
    }

    void ApplyVelocity(float dt) {
        Transform@ tf = GetTransform();
        if (tf is null) return;
        float horizontalLimit = IsDashing() ? owner.dashSpeed : owner.maxVelocity.x;
        velocity.x = Clamp(velocity.x, -horizontalLimit, horizontalLimit);
        velocity.y = Clamp(velocity.y, owner.minVelocity.y, owner.maxVelocity.y);
        // 接地中は接地面の法線と逆方向へ押し付けて、下り坂や動く床から離れないようにする
        Vector3 stick(0.0f, 0.0f, 0.0f);
        if (IsGrounded() && !isJumping && velocity.y <= 0.0f && !IsDashing()) {
            // 符号を誤って負にしても上へ押し上げないよう、常に地面へ向かう向きで使う（負だと着地後に上下に震える）
            stick = groundHitNormal * (-Abs(owner.groundStickSpeed));
            stick.z = 0.0f;
        }
        Vector3 motion=(velocity+surfaceVelocity+slideVelocity+stick)*Min(dt,.1f);
        int steps = int(Ceil(motion.Length() / .10f));
        if (steps < 1) steps = 1;
        if (steps > 256) steps = 256;
        Vector3 increment=motion/float(steps);
        for(int step=0;step<steps;++step){
            Vector3 before = tf.GetTranslate();
            tf.SetTranslate(before + increment);
            if(!ResolveMovementOverlap()){
                tf.SetTranslate(before);
                if (Abs(increment.x) > .00001f) {
                    increment.x = 0;
                    velocity.x = 0;
                    slideVelocity.x = 0;
                    surfaceVelocity.x = 0;
                    if (IsDashing()) dashTimer = 0;
                } else {
                    increment.y = 0;
                    velocity.y = 0;
                }
            }
        }
    }

    // カメラ等の追従先を配置するための水平速度（自機速度・滑り・床速度を合算し、Y成分を除いたもの）
    Vector3 GetHorizontalVelocity() const {
        Vector3 horizontalVelocity = velocity + slideVelocity + surfaceVelocity;
        horizontalVelocity.y = 0.0f;
        return horizontalVelocity;
    }

    // 死亡・リスポーン時に移動関連の速度を全てリセットする
    void ResetVelocities() {
        rawGroundDelta = Vector3();
        hasGroundContact = false;
        isOnSteepSlopeContact = false;
        groundHitNormal = Vector3(0, 1, 0);
        airborneTime = 1000;
        state = PlayerGroundState::Airborne;
        wasGrounded = false;
        isJumping = false;
        wasJumping = false;
        velocity = Vector3(0.0f, 0.0f, 0.0f);
        slideVelocity = Vector3(0.0f, 0.0f, 0.0f);
        surfaceVelocity = Vector3(0.0f, 0.0f, 0.0f);
        dashTimer = 0.0f; dashCooldownTimer = 0.0f; airDashUsed = false; airJumpUsed = false;
        crouchChargeTime = 0.0f; superJumpReady = false;
    }

    // 外部要因（バネ・踏み台など）で速度を強制的に上書きして空中状態へ遷移させる
    void ApplyExternalVelocity(const Vector3 &in newVelocity) {
        ResetVelocities();
        velocity = newVelocity;
        state = PlayerGroundState::Airborne;
        airborneTime = owner.groundedGraceTime + 1.0f;
        hasGroundContact = false;
    }

    // 速度ベクトルvから、surfaceNormal方向へ侵入する成分だけを取り除いたものを返す
    Vector3 CancelIntoSurface(const Vector3 &in v, const Vector3 &in surfaceNormal) const {
        float intoSurface = v.Dot(surfaceNormal);
        return (intoSurface < 0.0f) ? (v - surfaceNormal * intoSurface) : v;
    }

    bool QueryPlayerBox(CollisionShape3D &out shape){
        BoxCollider@ box;
        Transform@ tf = GetTransform();
        if (tf is null || !GetComponent(@box) || !box.IsActive()) return false;
        Vector3 size = box.GetSize(), scale = tf.GetScale();
        shape.type = CollisionShapeType3D::Box;
        shape.center = tf.GetWorldPosition() + box.GetCenter();
        shape.halfExtents = Vector3(Abs(size.x * scale.x), Abs(size.y * scale.y), Abs(size.z * scale.z)) * .5f;
        return true;
    }
    void ProbeGround(){
        if (hasGroundContact || velocity.y > 0 || isJumping) return;
        CollisionShape3D shape;
        if (!QueryPlayerBox(shape)) return;
        shape.center.y -= .035f;
        shape.halfExtents.x *= .97f;
        array<CollisionHit@>@ hits=QueryCollision3D(shape,false,GetOwnerObject());
        for (uint i = 0; i < hits.length(); ++i) {
            CollisionHit@ h = hits[i];
            if (h.otherCollider is null || h.otherCollider.GetTag() != groundColliderTag || h.normal.y <= owner.groundedThreshold) continue;
            hasGroundContact = true;
            groundHitNormal = h.normal;
            isOnSteepSlopeContact = h.normal.y < owner.slideThreshold;
            rawGroundDelta = Vector3();
            Transform@ surface;
            PreTransform@ previous;
            if (h.otherObject !is null && h.otherObject.GetComponent(@surface) && h.otherObject.GetComponent(@previous))
                rawGroundDelta = surface.GetWorldPosition() - previous.GetPreviousWorldPosition();
            break;
        }
    }
    bool TryQueryStep(CollisionShape3D shape){
        if (!(hasGroundContact || IsGrounded()) || velocity.y > 0 || isJumping) return false;
        Vector3 center = shape.center;
        shape.center.y += .078f;
        if (GroundOverlap(shape)) return false;
        float low=0,high=.078f;for(uint i=0;i<5;++i){float middle=(low+high)*.5f;shape.center.y=center.y+middle;if(GroundOverlap(shape))low=middle;else high=middle;}
        GetTransform().SetTranslate(GetTransform().GetTranslate() + Vector3(0, high + .002f, 0));
        return true;
    }
    bool ResolveMovementOverlap(){
        for (int pass = 0; pass < 5; ++pass) {
            CollisionShape3D shape;
            if (!QueryPlayerBox(shape)) return true;
            array<CollisionHit@>@ hits = QueryCollision3D(shape, false, GetOwnerObject());
            int best = -1;
            float deepest = .0002f;
            for (uint i = 0; i < hits.length(); ++i)
                if (hits[i].otherCollider !is null && hits[i].otherCollider.GetTag() == groundColliderTag &&
                    hits[i].penetration > deepest) {
                    best = int(i);
                    deepest = hits[i].penetration;
                }
            if (best < 0) return true;
            CollisionHit@ hit = hits[uint(best)];
            Vector3 n = hit.normal;
            n.z = 0;
            if (n.LengthSquared() < .01f) return false;
            if(Abs(n.x)>.5f&&Abs(n.y)<.2f&&TryQueryStep(shape))continue;
            Vector3 correction=n*(hit.penetration+.0005f);
            if(n.y>owner.groundedThreshold){
                correction=Vector3(0,(hit.penetration+.0005f)/n.y,0);
                // ProbeGroundより先にここで接地した場合も、乗っている床の移動量を測って動く床に追従させる
                if(!hasGroundContact)rawGroundDelta=MeasureSurfaceDelta(hit.otherObject);
                hasGroundContact = true;
                groundHitNormal = n;
                isOnSteepSlopeContact = n.y < owner.slideThreshold;
            }
            GetTransform().SetTranslate(GetTransform().GetTranslate() + correction);
            velocity = CancelIntoSurface(velocity, n);
            slideVelocity = CancelIntoSurface(slideVelocity, n);
        }
        CollisionShape3D remaining;
        if (!QueryPlayerBox(remaining)) return true;
        return !GroundOverlap(remaining);
    }
    // 床オブジェクトの前フレームからのワールド移動量（親子関係で動く床も含む）
    Vector3 MeasureSurfaceDelta(Object@ surfaceObject){
        Transform@ surface;
        PreTransform@ previous;
        if(surfaceObject is null||!surfaceObject.GetComponent(@surface)||!surfaceObject.GetComponent(@previous))return Vector3();
        return surface.GetWorldPosition()-previous.GetPreviousWorldPosition();
    }
    bool GroundOverlap(const CollisionShape3D &in shape) {
        array<CollisionHit@>@ hits=QueryCollision3D(shape,false,GetOwnerObject());
        for(uint i=0;i<hits.length();++i)
            if(hits[i].otherCollider !is null&&hits[i].otherCollider.GetTag()==groundColliderTag&&hits[i].penetration>.0001f)return true;
        return false;
    }

    void HandleCollisionStay(const HitInfo &in hit) {
        if (hit.otherObject is null || hit.otherCollider is null) return;
        // トリガーのコライダーは接触の通知だけを受け取り、接地判定も押し戻しも行わない（すり抜ける）
        if (hit.otherCollider.IsTrigger()) return;
        if (hit.otherCollider.GetTag() != groundColliderTag) return;
        // 一括で届くコールバックには、先行する接触補正やテレポートより前の位置が含まれることがある。
        // 衝突は現在のトランスフォームから解決し、補正前の古いめり込みベクトルを合算しない。
        ResolveMovementOverlap();
    }
}
