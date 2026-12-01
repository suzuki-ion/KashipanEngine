// 敵接触の検知、被ダメージ、ノックバック、死亡コライダー、ギミックからのダメージ要求を担当する
class PlayerCombat {
    Player@ owner;
    PlayerMovement@ movement;
    PlayerDamageFlash@ damageFlash;

    bool isCollidingWithEnemy = false;
    bool enemyBounceRequested = false;
    Vector3 enemyHitNormal = Vector3(0.0f, 0.0f, 0.0f);
    Object@ collidingEnemyObject;
    float damageCooldownTimer = 0.0f;
    // ギミック（トゲ・大砲の弾など）は別スクリプトから「Player.HazardSequence」を増やして通知する
    int lastHazardSequence = 0;

    Tag enemyColliderTag = Tag("EnemySphere");
    Tag deathLineColliderTag = Tag("DeathLine");
    Tag legacyDeathColliderTag = Tag("Death");

    PlayerCombat(Player@ inOwner, PlayerMovement@ inMovement, PlayerDamageFlash@ inDamageFlash) {
        @owner = inOwner;
        @movement = inMovement;
        @damageFlash = inDamageFlash;
        GetScene().GetVariable("Player.HazardSequence", lastHazardSequence);
    }

    void HandleCollisionEnter(const HitInfo &in hit) {
        if (hit.otherObject is null || hit.otherCollider is null) return;
        if (hit.otherCollider.GetTag() == enemyColliderTag) {
            if (!isCollidingWithEnemy) {
                isCollidingWithEnemy = true;
                enemyHitNormal = hit.normal;
                @collidingEnemyObject = hit.otherObject;
            }
        } else if (hit.otherCollider.GetTag() == deathLineColliderTag ||
                   hit.otherCollider.GetTag() == legacyDeathColliderTag) {
            // 死亡判定のコライダーに触れたら即座にHPを0にする
            owner.currentHp = 0;
        }
    }

    void UpdateDamageCooldown(float dt) {
        if (damageCooldownTimer > 0.0f) {
            damageCooldownTimer -= dt;
        }
    }

    bool IsInvulnerable() const {
        return damageCooldownTimer > 0.0f || movement.IsDashing();
    }

    // 敵の上以外から触れた場合にダメージを受ける（上から踏んだ場合はバウンド処理に任せる）
    void CheckEnemyDamage(float moveDirection) {
        if (!isCollidingWithEnemy) return;
        if (enemyHitNormal.y > owner.enemyCollisionThreshold) return; // 踏みつけ自体では自分はダメージを受けない
        if (IsInvulnerable()) return;
        TakeDamage(owner.damageAmount, enemyHitNormal, moveDirection);
    }

    // トゲや弾などのギミックからのダメージ要求を処理する（ダッシュ中・無敵時間中は無効）
    void CheckHazards(float moveDirection) {
        int sequence = lastHazardSequence;
        GetScene().GetVariable("Player.HazardSequence", sequence);
        if (sequence == lastHazardSequence) return;
        lastHazardSequence = sequence;
        if (IsInvulnerable()) return;
        float sourceX = GetTransform().GetTranslate().x;
        GetScene().GetVariable("Player.HazardSourceX", sourceX);
        float dx = GetTransform().GetTranslate().x - sourceX;
        Vector3 normal = Vector3(Abs(dx) < 0.05f ? 0.0f : Sign(dx), 0.5f, 0.0f);
        TakeDamage(owner.damageAmount, normal, moveDirection);
    }

    void TakeDamage(int amount, const Vector3 &in hitNormal, float moveDirection) {
        owner.currentHp -= amount;
        damageCooldownTimer = owner.damageCooldown;
        damageFlash.StartFlash(owner.damageCooldown);

        // 敵と反対方向へノックバック（横方向は接触方向、縦方向は常に上向きへポップさせる）
        float knockbackDirX = (hitNormal.x != 0.0f) ? Sign(hitNormal.x) : -Sign(moveDirection);
        movement.velocity.x = knockbackDirX * owner.knockbackPower.x;
        movement.velocity.y = owner.knockbackPower.y;
    }

    // リスポーン時、無敵猶予として damageCooldown をそのまま流用する
    void ResetAfterRespawn() {
        damageCooldownTimer = owner.damageCooldown;
        enemyBounceRequested = false;
    }
}
