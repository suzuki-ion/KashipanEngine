#include "../SceneValues.as"
#include "../LightTown/ExpeditionObjects.as"
#include "../LightTown/TownLanguage.as"

// アクションステージで共通に使う小物。
// ギミックはそれぞれ独立したScriptComponentBehavior（プレハブ）で、互いのやり取りはシーン変数で行う。
//   Signal.<名前>        : スイッチのオン／オフ（スイッチが書き、扉・壁・床が読む）
//   Action.Notice / Action.NoticeTime : 画面上部に出す短い通知（ActionStageControllerが表示する）
//   Action.InteractTime  : 操作ボタン（E）を最後に使った時刻。1回の入力で複数のギミックが反応しないようにする
//   Player.*             : プレイヤーの状態（Player.asが毎フレーム書く）

// 自分の子オブジェクトを名前で探す（同名の部品が複数のプレハブにあっても、自分の子だけを返す）
Object@ ActionFindChild(Object@ owner, const string &in name) {
    if (owner is null) return null;
    array<Object@>@ candidates = GetScene().GetObjects(name);
    string id = owner.GetUUID();
    for (uint i = 0; i < candidates.length(); ++i) {
        Object@ parent = candidates[i].GetTransform().GetParentObject();
        if (parent !is null && parent.GetUUID() == id) return candidates[i];
    }
    return null;
}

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

// 名前付きのオン／オフ信号（シーン変数 Signal.<名前>）。スイッチが書き込み、扉・壁・床などが読む。
class ActionSignals {
    bool Get(const string &in name) {
        bool value = false;
        if (name != "") value = SceneValue("Signal." + name, value);
        return value;
    }
    void Set(const string &in name, bool value) {
        if (name != "") GetScene().SetVariable("Signal." + name, value);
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
    string message;            // ギミックが出したい短い通知（コントローラーが表示する）
    float messageTimer = 0;

    // プレイヤーを見つけて使える状態にする。見つからなければfalse
    bool Initialize() {
        @scene = GetScene();
        @player = scene.GetObject("Player");
        if (player is null) return false;
        player.GetComponent(@playerScript);
        return true;
    }
    void Refresh(float frameDelta) {
        dt = frameDelta; clock += frameDelta;
        playerPos = player.GetTransform().GetTranslate();
        moveInput = SceneValue("Player.MoveInput", moveInput);
        facing = SceneValue("Player.Facing", facing);
        velocityY = SceneValue("Player.VelocityY", velocityY);
        grounded = SceneValue("Player.Grounded", grounded);
        crouching = SceneValue("Player.Crouching", crouching);
        dashing = SceneValue("Player.Dashing", dashing);
        attackSequence = SceneValue("Player.AttackSequence", attackSequence);
        attackFacing = SceneValue("Player.AttackFacing", attackFacing);
        attackThisFrame = attackSequence != lastAttackSequence;
        lastAttackSequence = attackSequence;
        interactPressed = IsCommandTriggered("PlayerInteract");
        interactConsumed = false;
        carrying = SceneValue("Player.Carrying", carrying);
        if (messageTimer > 0) messageTimer -= frameDelta;
    }
    // 1回の操作入力は1つのギミックだけが使う（同じフレームに別のギミックが使っていれば使えない）
    bool ConsumeInteract() {
        if (!interactPressed || interactConsumed) return false;
        double now = GetMonotonicSeconds(), last = -1;
        last = SceneValue("Action.InteractTime", last);
        if (last >= 0 && now - last < .08) return false;
        scene.SetVariable("Action.InteractTime", now);
        interactConsumed = true;
        return true;
    }
    void SetCarrying(bool value) {
        carrying = value;
        scene.SetVariable("Player.Carrying", value);
    }
    // 画面上部の短い通知（ActionStageControllerが表示する）
    void Notify(const string &in text, float seconds = 2.5f) {
        message = text; messageTimer = seconds;
        scene.SetVariable("Action.Notice", text);
        scene.SetVariable("Action.NoticeTime", float(seconds));
    }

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
        sequence = SceneValue("Player.HazardSequence", sequence);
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
        // 光の範囲はプレハブの子として置かれることがあるため、ワールド座標で見る
        Vector3 c = zones[i].GetTransform().GetWorldPosition();
        float r = zones[i].GetTransform().GetWorldScale().x + margin;
        float dx = p.x - c.x, dy = p.y - c.y;
        if (dx * dx + dy * dy <= r * r) return true;
    }
    return false;
}
