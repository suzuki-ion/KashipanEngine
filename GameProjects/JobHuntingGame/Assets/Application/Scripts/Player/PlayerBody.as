// プレイヤーの当たり判定（立ち／しゃがみ）を担当する。
// 変身機能は削除し、人型＋縦長のBox判定だけを使う。しゃがむとBoxの高さを半分にして、
// 低い隙間をくぐったり大砲の弾を避けたりできるようにする。
class PlayerBody {
    Player@ owner;

    // 立ち姿勢のBox判定（足元がTransform位置-1、頭が+1）
    Vector3 standSize = Vector3(1.0f, 2.0f, 1.0f);
    Vector3 standCenter = Vector3(0.0f, 0.0f, 0.0f);
    // しゃがみ姿勢のBox判定（足元の高さは変えずに上半分を縮める）
    Vector3 crouchSize = Vector3(1.0f, 1.0f, 1.0f);
    Vector3 crouchCenter = Vector3(0.0f, -0.5f, 0.0f);

    bool crouching = false;

    // Enemy.as側の踏まれ判定がこのタグを参照する
    string colliderTagName = "PlayerSphere";

    PlayerBody(Player@ inOwner) {
        @owner = inOwner;
    }

    void Awake() {
        // 旧シーンに残っている球体・円錐用の判定と球体メッシュは使わない
        SphereCollider@ sphere;
        if (GetComponent(@sphere)) sphere.SetActive(false);
        MeshCollider@ cone;
        if (GetComponent(@cone)) cone.SetActive(false);
        MeshRenderer@ primitive;
        if (GetComponent(@primitive)) primitive.SetActive(owner.humanoidVisual is null);
        BoxCollider@ box;
        if (GetComponent(@box)) {
            box.SetActive(true);
            box.SetTag(colliderTagName);
            box.SetContinuousDetection(true);
        }
        Apply(false);
        GetTransform().SetRotate(Vector3(0.0f, 0.0f, 0.0f));
    }

    void Apply(bool crouch) {
        crouching = crouch;
        BoxCollider@ box;
        if (!GetComponent(@box)) return;
        box.SetSize(crouch ? crouchSize : standSize);
        box.SetCenter(crouch ? crouchCenter : standCenter);
    }

    // 立ち上がれるだけの空間が頭上にあるか（しゃがみで隙間に入った後の判定用）
    bool CanStand() {
        if (!crouching) return true;
        Transform@ tf = GetTransform();
        if (tf is null) return true;
        CollisionShape3D shape;
        shape.type = CollisionShapeType3D::Box;
        Vector3 scale = tf.GetScale();
        shape.center = tf.GetWorldPosition() + standCenter + Vector3(0.0f, 0.02f, 0.0f);
        shape.halfExtents = Vector3(Abs(standSize.x * scale.x) * 0.45f, Abs(standSize.y * scale.y) * 0.5f - 0.03f, Abs(standSize.z * scale.z) * 0.45f);
        array<CollisionHit@>@ hits = QueryCollision3D(shape, false, GetOwnerObject());
        for (uint i = 0; i < hits.length(); ++i) {
            if (hits[i].otherCollider is null) continue;
            if (hits[i].otherCollider.GetTag() == Tag("GroundBox") && hits[i].penetration > 0.001f) return false;
        }
        return true;
    }
}
