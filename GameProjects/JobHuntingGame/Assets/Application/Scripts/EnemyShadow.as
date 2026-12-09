// 影ぼうし：Enemy.asのshadowModeで有効になる拡張。
// 暗闇では体が見えず（目だけ光る）、踏みつけも攻撃も効かない。近くのプレイヤーを追いかける。
// 光の範囲（名前が "LightZone" のオブジェクト）に入ると姿を現してひるみ、倒せるようになる。
// 移動・接地・段差での反転・撃破処理はEnemy.asのものをそのまま使う。
//
// LightZone の決まり：Transformの位置を中心、Scale.x を半径（XY平面の距離）として扱う。
// 非アクティブなLightZoneは無視するので、点灯・消灯できる照明にもそのまま使える。

class EnemyShadow {
    Enemy@ body;
    Object@ owner;
    MeshRenderer@ bodyRenderer;
    Object@ glow;                       // プレハブ子の点光源。暗闇では消す
    array<Object@>@ eyes = array<Object@>();
    array<MeshRenderer@>@ eyeRenderers = array<MeshRenderer@>();
    array<Object@>@ zones;

    // 調整値
    float darkSpeed = 1.4f;             // 暗闇で巡回するときの速度
    float chaseSpeed = 2.6f;            // 暗闇でプレイヤーを追うときの速度
    float litSpeed = 0.5f;              // 光の中でひるんでいるときの速度
    float chaseRange = 7.0f;            // 追跡を始める水平距離
    float chaseHeight = 1.6f;           // 追跡する高さの差（別の段にいるプレイヤーは追わない）
    float zoneRefreshInterval = 0.25f;  // LightZone一覧の再取得間隔（照明の生成・削除に追従する）

    Vector4 bodyColor = Vector4(0.28f, 0.12f, 0.42f, 1.0f);
    Vector4 darkEyeColor = Vector4(1.0f, 0.85f, 0.3f, 1.0f);
    Vector4 litEyeColor = Vector4(1.0f, 1.0f, 1.0f, 1.0f);
    Vector4 guardEyeColor = Vector4(1.0f, 0.2f, 0.15f, 1.0f);

    bool lit = false;
    float zoneTimer = 0.0f;
    float flashTimer = 0.0f;            // 光に入った瞬間の白い点滅
    float guardTimer = 0.0f;            // 攻撃を弾いた瞬間の赤い目
    float clock = 0.0f;

    EnemyShadow(Enemy@ inBody, Object@ inOwner) {
        @body = inBody;
        @owner = inOwner;
        owner.GetComponent(@bodyRenderer);
        @glow = FindChild("PrefabEnemyPart1");
        CreateEyes();
        // 光の中で倒されたとき、光ったまま残らないようにする
        if (glow !is null) body.objectsToDisableOnDefeat.insertLast(glow);
        ApplyLit(false);
    }

    // 複製した階層内から、自分の子だけを探す（他の敵の同名パーツを拾わないため）
    Object@ FindChild(const string &in name) {
        array<Object@>@ candidates = GetScene().GetObjects(name);
        for (uint i = 0; i < candidates.length(); ++i) {
            Object@ parent = candidates[i].GetTransform().GetParentObject();
            if (parent !is null && parent.GetUUID() == owner.GetUUID()) return candidates[i];
        }
        return null;
    }

    void CreateEyes() {
        Scene@ scene = GetScene();
        Object@ screen = scene.GetObject("TownScreen");
        for (int side = -1; side <= 1; side += 2) {
            Object@ eye = scene.CreateObject("ShadowEnemyEye");
            MeshFilter@ filter; MeshRenderer@ renderer;
            eye.AddComponent(@filter); eye.AddComponent(@renderer);
            filter.SetMeshHandle(GetModelHandleFromAssetPath("PrimitiveMesh-UVSphere"));
            renderer.SetPipelineName("Object3D.Solid.BlendNormal");
            if (screen !is null) renderer.SetTargetObject(screen);
            // 暗闇でも見えるよう、ライティングを受けない材質にする
            renderer.SetMaterialName("TownGridUnlit");
            renderer.SetCastShadows(false);
            renderer.SetInstanceColor(darkEyeColor);
            eye.GetTransform().SetParentObject(owner);
            eye.GetTransform().SetTranslate(Vector3(float(side) * 0.17f, 0.12f, -0.46f));
            eye.GetTransform().SetScale(Vector3(0.12f, 0.17f, 0.06f));
            eyes.insertLast(eye);
            eyeRenderers.insertLast(renderer);
            // 撃破時はEnemy.asの既存処理で一緒に消える
            if (body.objectsToDisableOnDefeat is null) @body.objectsToDisableOnDefeat = array<Object@>();
            body.objectsToDisableOnDefeat.insertLast(eye);
        }
    }

    bool InLight(const Vector3 &in p) {
        if (zones is null) return false;
        for (uint i = 0; i < zones.length(); ++i) {
            Object@ zone = zones[i];
            if (zone is null || !zone.IsActive()) continue;
            // 光の範囲はプレハブ（街灯・ランタン）の子として置かれることがあるため、ワールド座標で見る
            Vector3 c = zone.GetTransform().GetWorldPosition();
            float r = zone.GetTransform().GetWorldScale().x;
            float dx = p.x - c.x, dy = p.y - c.y;
            if (dx * dx + dy * dy <= r * r) return true;
        }
        return false;
    }

    void Update(float dt) {
        clock += dt;
        if (flashTimer > 0.0f) flashTimer -= dt;
        if (guardTimer > 0.0f) guardTimer -= dt;

        zoneTimer -= dt;
        if (zones is null || zoneTimer <= 0.0f) {
            @zones = GetScene().GetObjects("LightZone");
            zoneTimer = zoneRefreshInterval;
        }

        Vector3 p = owner.GetTransform().GetTranslate();
        bool inLight = InLight(p);
        if (inLight != lit) {
            ApplyLit(inLight);
            if (inLight) flashTimer = 0.25f;
        }
        body.invulnerable = !lit;

        UpdateMovement(p);
        UpdateVisual();
    }

    void UpdateMovement(const Vector3 &in p) {
        if (lit) { body.moveSpeed = litSpeed; return; }
        float speed = darkSpeed;
        Object@ player = GetScene().GetObject("Player");
        if (player !is null) {
            Vector3 d = player.GetTransform().GetTranslate() - p;
            if (Abs(d.x) < chaseRange && Abs(d.y) < chaseHeight && Abs(d.x) > 0.3f) {
                float direction = d.x > 0.0f ? 1.0f : -1.0f;
                // 直前に床の端で引き返した方向へは追わず、端で待ち伏せする（落ちたり端で震えたりしないため）
                if (body.edgeTurnTimer > 0.0f && direction == body.edgeBlockedDirection) {
                    speed = 0.0f;
                } else {
                    body.moveDirection = direction;
                    speed = chaseSpeed;
                }
            }
        }
        body.moveSpeed = speed;
    }

    void ApplyLit(bool value) {
        lit = value;
        if (bodyRenderer !is null) bodyRenderer.SetActive(lit);
        if (glow !is null) glow.SetActive(lit);
    }

    void UpdateVisual() {
        if (bodyRenderer !is null && lit) {
            float t = flashTimer > 0.0f ? flashTimer / 0.25f : 0.0f;
            bodyRenderer.SetInstanceColor(bodyColor * (1.0f - t) + Vector4(1, 1, 1, 1) * t);
        }
        Vector4 eyeColor = guardTimer > 0.0f ? guardEyeColor : (lit ? litEyeColor : darkEyeColor);
        // 光の中ではひるんで目が震える
        float shake = lit ? Sin(clock * 40.0f) * 0.03f : 0.0f;
        for (uint i = 0; i < eyes.length(); ++i) {
            float side = i == 0 ? -1.0f : 1.0f;
            eyes[i].GetTransform().SetTranslate(Vector3(side * 0.17f + shake, 0.12f, -0.46f));
            eyeRenderers[i].SetInstanceColor(eyeColor);
        }
    }

    // 暗闇で踏まれた・攻撃された（Enemy.asから通知）
    void OnGuard() {
        guardTimer = 0.3f;
    }
}
