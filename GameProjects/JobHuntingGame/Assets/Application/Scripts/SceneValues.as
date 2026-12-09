// シーン変数・グローバル変数を安全に読むための関数。
// GetVariable / GetGlobalVariable は、変数が無い（まだ書かれていない）か型が違うと false を返して何も書き込まない。
// そのとき受け取り側の bool / int / float などは初期化されない一時領域の値になり、
// 「未設定なのに true になる」などの誤動作が起きる。ここでは書き込まれたときだけ値を使い、それ以外は既定値を返す。
//   例： bool unlocked = SceneValue("Stage.AbilityTrial", false);
bool SceneValue(const string &in key, bool fallback) { bool value; return GetScene().GetVariable(key, value) ? value : fallback; }
int SceneValue(const string &in key, int fallback) { int value; return GetScene().GetVariable(key, value) ? value : fallback; }
float SceneValue(const string &in key, float fallback) { float value; return GetScene().GetVariable(key, value) ? value : fallback; }
double SceneValue(const string &in key, double fallback) { double value; return GetScene().GetVariable(key, value) ? value : fallback; }
string SceneValue(const string &in key, const string &in fallback) { string value; return GetScene().GetVariable(key, value) ? value : fallback; }
Vector3 SceneValue(const string &in key, const Vector3 &in fallback) { Vector3 value; return GetScene().GetVariable(key, value) ? value : fallback; }
bool GlobalValue(const string &in key, bool fallback) { bool value; return GetScene().GetGlobalVariable(key, value) ? value : fallback; }
