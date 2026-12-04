// 滑車のリフト。このスクリプトを付けたオブジェクト1つが親になり、Start時に
// 左右の足場・ロープ・滑車・梁を子オブジェクトとして生成する（親を動かせば全体が動く）。
//
// ロープでつながった左右2つの足場は、重い側が下がり反対側が同じだけ上がる。足場は常に水平。
// 載っている重さは足場の上の当たり判定で調べる（Playerタグのオブジェクト＝playerWeight、
// heavyObjectNameと同名のオブジェクト＝heavyObjectWeight）。
//
// 位置はすべて親からの相対値。親のスケールは(1,1,1)のまま使う想定。
class PulleyLift : ScriptComponentBehavior {
    [Header("配置")]
    [SerializeField, Tooltip("左の滑車の位置（親からの相対位置）")]
    Vector3 leftWheel = Vector3(-3.0f, 7.0f, 0.0f);
    [SerializeField, Tooltip("右の滑車の位置（親からの相対位置）")]
    Vector3 rightWheel = Vector3(3.0f, 7.0f, 0.0f);
    [SerializeField, Tooltip("釣り合っているときの、滑車から足場の上面までのロープの長さ（m）")]
    float ropeLength = 6.0f;
    [SerializeField, Tooltip("足場の大きさ（幅・厚さ・奥行き）")]
    Vector3 platformSize = Vector3(2.2f, 0.3f, 2.0f);

    [Header("動き")]
    [SerializeField, Tooltip("釣り合いの位置から上下に動ける最大量（±m）")]
    float maxTravel = 2.4f;
    [SerializeField, Tooltip("左右の重さの差1あたりの移動量（m）")]
    float travelPerWeight = 1.0f;
    [SerializeField, Tooltip("足場が動く速さ（m/秒）")]
    float speed = 2.2f;

    [Header("重さ")]
    [SerializeField, Tooltip("プレイヤー（Playerタグ）の重さ")]
    float playerWeight = 1.0f;
    [SerializeField, Tooltip("重い物として数えるオブジェクトの名前")]
    string heavyObjectName = "ActionBox";
    [SerializeField, Tooltip("重い物1つあたりの重さ")]
    float heavyObjectWeight = 3.0f;

    [Header("見た目")]
    [SerializeField, Tooltip("描画先のスクリーン。未指定ならTownScreen→MainScreenの順で探す")]
    Object@ renderTarget;
    [SerializeField, Tooltip("梁と支柱を表示する")]
    bool showFrame = true;

    // 実行時の状態：右の足場が釣り合いの位置からどれだけ上がっているか（左は同じだけ下がる）
    float offset = 0.0f;
    Object@ leftPlatform; Object@ rightPlatform;
    Object@ leftRope; Object@ rightRope;
    Object@ screen;

    void Start() {
        Scene@ scene = GetScene();
        @screen = renderTarget;
        if (screen is null) @screen = scene.GetObject("TownScreen");
        if (screen is null) @screen = scene.GetObject("MainScreen");

        @leftPlatform = Platform("PulleyLiftPlatformLeft");
        @rightPlatform = Platform("PulleyLiftPlatformRight");
        @leftRope = Part("PulleyLiftRope", "PrimitiveMesh-Box", Vector3(), Vector3(.06f, 1, .06f), Vector4(.85f, .78f, .6f, 1));
        @rightRope = Part("PulleyLiftRope", "PrimitiveMesh-Box", Vector3(), Vector3(.06f, 1, .06f), Vector4(.85f, .78f, .6f, 1));
        array<Vector3> wheels = { leftWheel, rightWheel };
        for (uint i = 0; i < wheels.length(); ++i) {
            Object@ wheel = Part("PulleyLiftWheel", "PrimitiveMesh-Cylinder-Closed", wheels[i] + Vector3(0, 0, .2f), Vector3(.9f, .25f, .9f), Vector4(.55f, .55f, .6f, 1));
            wheel.GetTransform().SetRotate(Vector3(1.5707963f, 0, 0));
        }
        if (showFrame) {
            Vector3 middle = (leftWheel + rightWheel) * .5f;
            float span = Abs(rightWheel.x - leftWheel.x) + 1.2f;
            Part("PulleyLiftBeam", "PrimitiveMesh-Box", middle + Vector3(0, .45f, .4f), Vector3(span, .25f, .3f), Vector4(.35f, .3f, .26f, 1));
            // 支柱は親の位置（足元）から梁まで
            Part("PulleyLiftPost", "PrimitiveMesh-Box", Vector3(middle.x, (middle.y + .45f) * .5f, .8f), Vector3(.3f, middle.y + .45f, .3f), Vector4(.35f, .3f, .26f, 1));
        }
        Place();
    }

    Object@ Part(const string &in name, const string &in mesh, const Vector3 &in local, const Vector3 &in scale, const Vector4 &in color) {
        Object@ obj = GetScene().CreateObject(name);
        MeshFilter@ filter; MeshRenderer@ renderer;
        obj.AddComponent(@filter); obj.AddComponent(@renderer);
        filter.SetMeshHandle(GetModelHandleFromAssetPath(mesh));
        renderer.SetPipelineName("Object3D.Solid.BlendNormal");
        if (screen !is null) renderer.SetTargetObject(screen);
        renderer.SetInstanceColor(color);
        obj.GetTransform().SetParentObject(GetOwnerObject());
        obj.GetTransform().SetTranslate(local);
        obj.GetTransform().SetScale(scale);
        return obj;
    }
    // 乗れる足場（GroundBox）。動くのでPreTransformも付け、プレイヤーが乗って運ばれるようにする。
    // スクリプトから追加したコライダーは既定でオブジェクトのスケールに追従しないため、
    // 足場本体はスケール1のままコライダーの大きさをplatformSizeにし、見た目の板は子オブジェクトで拡大する。
    Object@ Platform(const string &in name) {
        Object@ obj = GetScene().CreateObject(name);
        obj.GetTransform().SetParentObject(GetOwnerObject());
        BoxCollider@ box; obj.AddComponent(@box);
        box.SetSize(platformSize); box.SetTag("GroundBox");
        PreTransform@ previous; obj.AddComponent(@previous);
        Object@ plank = Part(name + "Visual", "PrimitiveMesh-Box", Vector3(), platformSize, Vector4(.72f, .52f, .3f, 1));
        plank.GetTransform().SetParentObject(obj);
        plank.GetTransform().SetTranslate(Vector3());
        return obj;
    }

    // 足場の上面の高さ（親からの相対値）
    float LeftTop() { return leftWheel.y - ropeLength - offset; }
    float RightTop() { return rightWheel.y - ropeLength + offset; }

    // 足場の上に載っているものの重さ
    float Load(Object@ platform) {
        Transform@ tf = platform.GetTransform();
        CollisionShape3D shape;
        shape.type = CollisionShapeType3D::Box;
        shape.center = tf.GetWorldPosition() + Vector3(0, platformSize.y * .5f + .25f, 0);
        shape.halfExtents = Vector3(platformSize.x * .47f, .25f, platformSize.z * .5f);
        array<CollisionHit@>@ hits = QueryCollision3D(shape, false, platform);
        array<string> counted;
        float weight = 0;
        for (uint i = 0; i < hits.length(); ++i) {
            Object@ other = hits[i].otherObject;
            if (other is null) continue;
            string id = other.GetUUID();
            if (counted.find(id) >= 0) continue;
            if (other.GetTagName() == "Player") { weight += playerWeight; counted.insertLast(id); }
            else if (other.GetName() == heavyObjectName) { weight += heavyObjectWeight; counted.insertLast(id); }
        }
        return weight;
    }

    void Update() {
        if (leftPlatform is null) return;
        float dt = GetDeltaTime() * GetGameSpeed();
        float difference = Load(leftPlatform) - Load(rightPlatform);
        float target = Clamp(difference * travelPerWeight, -maxTravel, maxTravel);
        float step = speed * dt;
        offset += Clamp(target - offset, -step, step);
        Place();
    }

    void Place() {
        float leftTop = LeftTop(), rightTop = RightTop();
        leftPlatform.GetTransform().SetTranslate(Vector3(leftWheel.x, leftTop - platformSize.y * .5f, leftWheel.z));
        rightPlatform.GetTransform().SetTranslate(Vector3(rightWheel.x, rightTop - platformSize.y * .5f, rightWheel.z));
        PlaceRope(leftRope, leftWheel, leftTop);
        PlaceRope(rightRope, rightWheel, rightTop);
    }
    void PlaceRope(Object@ rope, const Vector3 &in wheel, float top) {
        float length = Max(wheel.y - top, .01f);
        rope.GetTransform().SetTranslate(Vector3(wheel.x, top + length * .5f, wheel.z + .2f));
        rope.GetTransform().SetScale(Vector3(.06f, length, .06f));
    }
}
