#include "../SceneValues.as"
#include "PlayerInput.as"
#include "PlayerBody.as"
#include "PlayerMovement.as"
#include "PlayerDamageFlash.as"
#include "PlayerCombat.as"
#include "PlayerMovementTarget.as"
#include "PlayerAttack.as"
#include "PlayerAnimation.as"

// プレイヤー本体。左右移動・ジャンプ・坂での滑り・ダッシュ（回避）・しゃがみ・攻撃を扱う。
// 超ジャンプと空中ジャンプは街のショップで解放する能力（ステージ側のお試しでも一時的に使える）。
class Player : ScriptComponentBehavior {
    [SerializeField, Tooltip("スキンメッシュとAnimatorを持つ表示用オブジェクト")]
    Object@ humanoidVisual;
    [Header("プレイヤーの基本設定")]

    [SerializeField, Tooltip("移動速度")]
    float moveSpeed = 0.1f;
    [SerializeField, Tooltip("ジャンプ力")]
    float jumpPower = 16.0f;
    [SerializeField, Tooltip("重力")]
    float gravity = 0.2f;
    [SerializeField, Tooltip("横方向の減速")]
    float lateralDeceleration = 0.1f;
    [SerializeField, Tooltip("最小速度")]
    Vector3 minVelocity = Vector3(-8.0f, -16.0f, -8.0f);
    [SerializeField, Tooltip("最大速度")]
    Vector3 maxVelocity = Vector3(8.0f, 16.0f, 8.0f);

    [Header("ダッシュ（回避）")]

    [SerializeField, Tooltip("ダッシュ中の横速度")]
    float dashSpeed = 17.0f;
    [SerializeField, Tooltip("ダッシュの継続時間（秒）。この間は無敵")]
    float dashDuration = 0.2f;
    [SerializeField, Tooltip("ダッシュの再使用までの時間（秒）")]
    float dashCooldown = 0.45f;

    [Header("しゃがみ・能力")]

    [SerializeField, Tooltip("しゃがみ中の最高速度の倍率")]
    float crouchSpeedRate = 0.4f;
    [SerializeField, Tooltip("物を持っている間の最高速度の倍率")]
    float carrySpeedRate = 0.8f;
    [SerializeField, Tooltip("しゃがんで静止してから超ジャンプの溜めが完了するまでの時間（秒）")]
    float superJumpChargeTime = 0.5f;
    [SerializeField, Tooltip("超ジャンプのジャンプ力倍率")]
    float superJumpMultiplier = 1.45f;
    [SerializeField, Tooltip("空中ジャンプのジャンプ力倍率")]
    float airJumpMultiplier = 0.85f;

    [Header("移動方向追従オブジェクト")]

    [SerializeField, Tooltip("プレイヤーの移動方向の先へ配置するオブジェクト")]
    Object@ movementTargetObject;
    [SerializeField, Tooltip("追従オブジェクトの基準位置に加算するオフセット")]
    Vector3 movementTargetOffset = Vector3(0.0f, 0.0f, 0.0f);
    [SerializeField, Tooltip("プレイヤーの水平速度に掛ける距離倍率")]
    float movementTargetDistanceMultiplier = 1.0f;

    [Header("接地・滑りの設定")]

    [SerializeField, Tooltip("地面との接触判定閾値")]
    float groundedThreshold = 0.4f;
    [SerializeField, Tooltip("敵との接触判定閾値")]
    float enemyCollisionThreshold = 0.4f;
    [SerializeField, Tooltip("プレイヤーが滑り始める地面の傾き閾値（接地面の法線Yがこの値未満なら滑る）")]
    float slideThreshold = 0.5f;
    [SerializeField, Tooltip("接地状態を維持する猶予時間（秒）。坂道や動く床で接触が瞬間的に途切れても着地判定が誤爆しないようにする")]
    float groundedGraceTime = 0.1f;
    [SerializeField, Tooltip("接地中に地面へ押し付ける速度（正の値。符号は無視される）。下り坂や下降する床から離れないようにする")]
    float groundStickSpeed = 2.0f;
    [SerializeField, Tooltip("急斜面を滑り落ちる基本加速度（斜面の角度によらず常にかかる分）")]
    float slideAcceleration = 0.5f;
    [SerializeField, Tooltip("斜面の角度に対する滑り加速度の上がり値（sin(斜面角度)にこの値を掛けた分が基本加速度へ加算される。急な斜面ほど速く滑る）")]
    float slideAngleAcceleration = 2.0f;
    [SerializeField, Tooltip("急斜面を滑り落ちる最大速度")]
    float maxSlideSpeed = 10.0f;

    [Header("プレイヤーの状態")]

    [SerializeField, Tooltip("最大HP")]
    int maxHp = 3;
    [SerializeField, Tooltip("現在のHP")]
    int currentHp = 3;
    [SerializeField, Tooltip("敵との接触で受けるダメージ量")]
    int damageAmount = 1;
    [SerializeField, Tooltip("被ダメージ後、連続でダメージを受けないようにする無敵時間（秒）")]
    float damageCooldown = 1.5f;
    [SerializeField, Tooltip("被ダメージ時のノックバック速度（X: 敵と反対方向の横速度, Y: 上方向のポップ速度）")]
    Vector3 knockbackPower = Vector3(4.0f, 6.0f, 0.0f);
    [SerializeField, Tooltip("被ダメージ時の点滅色")]
    Vector4 damageFlashColor = Vector4(1.0f, 0.2f, 0.2f, 1.0f);
    [SerializeField, Tooltip("被ダメージ時に点滅させる間隔（秒）")]
    float damageFlashInterval = 0.1f;

    // --- 責務ごとに分割したサブモジュール（Awake()で生成） ---
    PlayerInput@ input;
    PlayerBody@ body;
    PlayerMovement@ movement;
    PlayerDamageFlash@ damageFlash;
    PlayerCombat@ combat;
    PlayerMovementTarget@ movementTarget;
    PlayerAttack@ attack = PlayerAttack();
    PlayerAnimation@ animation;
    int attackSequence=0;
    float attackFacing=1;
    float attackAge=1;
    bool attackActive=false;

    void Awake() {
        @input = PlayerInput();
        @body = PlayerBody(this);
        @movement = PlayerMovement(this, body);
        @damageFlash = PlayerDamageFlash(this);
        @combat = PlayerCombat(this, movement, damageFlash);
        @movementTarget = PlayerMovementTarget(this);
        @animation = PlayerAnimation(this);

        body.Awake();
        animation.Initialize();
    }

    // 能力の解放状態。街のショップでの購入（グローバル変数）か、ステージのお試し（シーン変数）で有効になる
    bool SuperJumpUnlocked() {
        bool unlocked = false, trial = false;
        unlocked = GlobalValue("LightTown.SuperJumpUnlocked", unlocked);
        trial = SceneValue("Stage.AbilityTrial", trial);
        return unlocked || trial;
    }
    bool AirJumpUnlocked() {
        bool unlocked = false, trial = false;
        unlocked = GlobalValue("LightTown.AirJumpUnlocked", unlocked);
        trial = SceneValue("Stage.AbilityTrial", trial);
        return unlocked || trial;
    }
    // 箱やランタンを持っている間は攻撃・ダッシュができない（ステージ側がシーン変数で通知する）
    bool IsCarrying() {
        bool carrying = false;
        carrying = SceneValue("Player.Carrying", carrying);
        return carrying;
    }

    void Update() {
        const float dt = GetDeltaTime() * GetGameSpeed();

        input.Update();

        movement.isJumping = input.jumpTriggered;
        movement.UpdateGroundState(dt);
        movement.UpdateCrouch(dt, input.crouchHeld, input.moveDirection);
        movement.UpdateDash(dt, input.dashTriggered, input.moveDirection, attack.facing);
        movement.LateralMovement(input.moveDirection);
        movement.UpdateSlideVelocity(dt, input.moveDirection);
        movement.UpdateVerticalMotion(dt, combat.isCollidingWithEnemy, combat.enemyHitNormal, combat.enemyBounceRequested);
        combat.UpdateDamageCooldown(dt);
        combat.CheckEnemyDamage(input.moveDirection);
        combat.CheckHazards(input.moveDirection);
        movement.ApplyVelocity(dt);

        damageFlash.Update(dt);
        bool canAttack = currentHp > 0 && !IsCarrying() && !movement.IsDashing();
        if(currentHp<=0)attack.Reset();
        attack.Update(dt,input.moveDirection,input.attackTriggered&&canAttack);
        attackSequence=attack.sequence;attackFacing=attack.swingFacing;
        attackAge=attack.age;attackActive=attack.Active();
        CheckDeath();
        animation.Update(dt);
        // GetVariableはSerializeFieldのみを公開するため、実行時の状態はシーン変数で共有する。
        Scene@ scene = GetScene();
        scene.SetVariable("Player.AttackSequence",attackSequence);
        scene.SetVariable("Player.AttackFacing",attackFacing);
        scene.SetVariable("Player.Facing",attack.facing);
        scene.SetVariable("Player.AttackAge",attackAge);
        scene.SetVariable("Player.AttackActive",attackActive);
        scene.SetVariable("Player.Hp",currentHp);
        scene.SetVariable("Player.MaxHp",maxHp);
        scene.SetVariable("Player.MoveInput",input.moveDirection);
        scene.SetVariable("Player.Grounded",movement.IsGrounded());
        scene.SetVariable("Player.Crouching",movement.IsCrouching());
        scene.SetVariable("Player.Dashing",movement.IsDashing());
        scene.SetVariable("Player.VelocityY",movement.velocity.y);
        movementTarget.Update(movement);

        // 生の接触情報は毎フレームリセットする（次フレームの衝突コールバックで再設定される）
        movement.hasGroundContact = false;
        combat.isCollidingWithEnemy = false;
        combat.enemyBounceRequested = false;
    }

    void OnCollisionEnter(const HitInfo &in hit) {
        combat.HandleCollisionEnter(hit);
    }

    void OnCollisionStay(const HitInfo &in hit) {
        movement.HandleCollisionStay(hit);
    }

    // HPが0以下になった場合、シーン変数に保存されたチェックポイント座標からリスポーンする
    void CheckDeath() {
        if (currentHp > 0) return;
        Respawn();
    }
    void Respawn() {
        Transform@ tf = GetTransform();
        Scene@ scene = GetScene();
        Vector3 respawnPosition;
        bool hasCheckpoint = (scene !is null) && scene.GetVariable("CheckpointPosition", respawnPosition);
        if (tf !is null && hasCheckpoint) {
            tf.SetTranslate(respawnPosition);
        }

        movement.ResetVelocities();
        body.Apply(false);
        currentHp = maxHp;
        combat.ResetAfterRespawn();
        damageFlash.Stop();
        attack.Reset();
        attackActive=false;attackAge=1;
        int respawns = 0;
        respawns = SceneValue("Player.RespawnCount", respawns);
        scene.SetVariable("Player.RespawnCount", respawns + 1);
    }

    // 踏み台・バネなど外部から上向きに弾く（ステージ側からCallMethodで呼ぶ）
    void Launch(float power) {
        movement.ApplyExternalVelocity(Vector3(movement.velocity.x, jumpPower * power, 0.0f));
    }
}
