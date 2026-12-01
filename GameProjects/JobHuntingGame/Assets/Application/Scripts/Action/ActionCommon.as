#include "../LightTown/ExpeditionObjects.as"
#include "../LightTown/TownLanguage.as"

// アクションステージ（試作）で共通に使う小物。
// ギミックはScriptComponentを持たないクラスで、ActionStageControllerが毎フレームUpdateを呼ぶ。

// 当たり判定付きのブロック（GroundBoxタグ）。動かすものはPreTransformも付け、プレイヤーが乗って運ばれるようにする。
Object@ ActionBlock(Scene@ scene, const string &in name, const Vector3 &in pos, const Vector3 &in scale, const Vector4 &in color, bool movable = false) {
    Object@ obj = ExpeditionFloor(scene, name, pos, scale, color);
    if (obj is null) return null;
    if (movable) { PreTransform@ previous; obj.AddComponent(@previous); }
    return obj;
}

// ライティングを受けない見た目だけのメッシュ（暗闇でも見える輪郭・目・弾など）
Object@ ActionGlow(Scene@ scene, const string &in name, const string &in mesh, const Vector3 &in pos, const Vector3 &in scale, const Vector4 &in color) {
    Object@ obj = TownMesh(scene, name, mesh, pos, scale, color);
    MeshRenderer@ renderer;
    if (obj.GetComponent(@renderer)) { renderer.SetMaterialName("TownGridUnlit"); renderer.SetCastShadows(false); renderer.SetAllowInstancing(false); }
    return obj;
}

void ActionSetColor(Object@ obj, const Vector4 &in color) {
    if (obj is null) return;
    MeshRenderer@ renderer;
    if (obj.GetComponent(@renderer)) renderer.SetInstanceColor(color);
}

// 名前付きのオン／オフ信号。スイッチが書き込み、扉・壁・床などが読む。
class ActionSignals {
    array<string>@ names = array<string>();
    array<bool>@ values = array<bool>();
    bool Get(const string &in name) {
        int i = names.find(name);
        return i >= 0 && values[uint(i)];
    }
    void Set(const string &in name, bool value) {
        int i = names.find(name);
        if (i < 0) { names.insertLast(name); values.insertLast(value); return; }
        values[uint(i)] = value;
    }
}

// 毎フレームのプレイヤー情報と、ギミックからプレイヤーへの作用をまとめたもの
class ActionContext {
    Scene@ scene;
    Object@ player;
    ScriptComponent@ playerScript;
    ActionSignals@ signals = ActionSignals();
    float dt = 0;
    float clock = 0;
    Vector3 playerPos;
    float moveInput = 0;
    float facing = 1;
    float velocityY = 0;
    bool grounded = false;
    bool crouching = false;
    bool dashing = false;
    bool carrying = false;
    bool interactPressed = false;
    bool interactConsumed = false;
    int attackSequence = 0;
    int lastAttackSequence = 0;
    bool attackThisFrame = false;
    float attackFacing = 1;
    float lanternRadius = 0;   // ランタンを持っている間の照らす半径（持っていなければ0）
    string message;            // ギミックが出したい短い通知
    float messageTimer = 0;

    void Refresh(float frameDelta) {
        dt = frameDelta; clock += frameDelta;
        playerPos = player.GetTransform().GetTranslate();
        scene.GetVariable("Player.MoveInput", moveInput);
        scene.GetVariable("Player.Facing", facing);
        scene.GetVariable("Player.VelocityY", velocityY);
        scene.GetVariable("Player.Grounded", grounded);
        scene.GetVariable("Player.Crouching", crouching);
        scene.GetVariable("Player.Dashing", dashing);
        scene.GetVariable("Player.AttackSequence", attackSequence);
        scene.GetVariable("Player.AttackFacing", attackFacing);
        attackThisFrame = attackSequence != lastAttackSequence;
        lastAttackSequence = attackSequence;
        interactPressed = IsCommandTriggered("PlayerInteract");
        interactConsumed = false;
        if (messageTimer > 0) messageTimer -= frameDelta;
    }
    // 1回の操作入力は1つのギミックだけが使う
    bool ConsumeInteract() {
        if (!interactPressed || interactConsumed) return false;
        interactConsumed = true;
        return true;
    }
    void SetCarrying(bool value) {
        carrying = value;
        scene.SetVariable("Player.Carrying", value);
    }
    void Notify(const string &in text, float seconds = 2.5f) { message = text; messageTimer = seconds; }

    // プレイヤーの当たり判定（立ち：中心±(0.5,1)、しゃがみ：下半分）
    Vector3 PlayerCenter() { return crouching ? playerPos + Vector3(0, -0.5f, 0) : playerPos; }
    Vector3 PlayerHalf() { return crouching ? Vector3(0.45f, 0.5f, 0.45f) : Vector3(0.45f, 1.0f, 0.45f); }
    float PlayerFeet() { return playerPos.y - 1.0f; }
    bool TouchesPlayer(const Vector3 &in center, const Vector3 &in half) {
        Vector3 c = PlayerCenter(), h = PlayerHalf();
        return Abs(center.x - c.x) < half.x + h.x && Abs(center.y - c.y) < half.y + h.y;
    }
    // プレイヤーが上面に立っているか（xは幅の内側、足元が上面付近）
    bool StandsOn(const Vector3 &in center, const Vector3 &in half) {
        if (velocityY > 0.5f) return false;
        float top = center.y + half.y;
        return Abs(playerPos.x - center.x) < half.x + 0.3f && PlayerFeet() > top - 0.25f && PlayerFeet() < top + 0.2f;
    }
    // ギミックからのダメージ（Player側のPlayerCombat.CheckHazardsが処理する。ダッシュ中・無敵中は無効）
    void Hurt(float sourceX) {
        int sequence = 0;
        scene.GetVariable("Player.HazardSequence", sequence);
        scene.SetVariable("Player.HazardSourceX", sourceX);
        scene.SetVariable("Player.HazardSequence", sequence + 1);
    }
    // 上向きに弾く（踏み台）
    void Launch(float power) {
        if (playerScript !is null) playerScript.CallMethod("Launch", power);
    }
    // 攻撃が当たる範囲か（攻撃した瞬間だけtrue）
    bool AttackHits(const Vector3 &in target, float reach = 1.9f) {
        if (!attackThisFrame) return false;
        float x = (target.x - playerPos.x) * attackFacing;
        return x >= -0.3f && x <= reach && Abs(target.y - playerPos.y) < 1.4f;
    }
    bool Near(const Vector3 &in target, float distance) {
        Vector3 d = target - playerPos; d.z = 0;
        return d.LengthSquared() < distance * distance;
    }
}

// ある点がランタンの光や光の範囲（LightZone）に入っているか
bool ActionIsLit(ActionContext@ ctx, const Vector3 &in p, float margin = 0) {
    if (ctx.lanternRadius > 0) {
        Vector3 d = p - ctx.playerPos; d.z = 0;
        float r = ctx.lanternRadius + margin;
        if (d.LengthSquared() < r * r) return true;
    }
    array<Object@>@ zones = ctx.scene.GetObjects("LightZone");
    for (uint i = 0; i < zones.length(); ++i) {
        if (!zones[i].IsActive()) continue;
        Vector3 c = zones[i].GetTransform().GetTranslate();
        float r = zones[i].GetTransform().GetScale().x + margin;
        float dx = p.x - c.x, dy = p.y - c.y;
        if (dx * dx + dy * dy <= r * r) return true;
    }
    return false;
}
