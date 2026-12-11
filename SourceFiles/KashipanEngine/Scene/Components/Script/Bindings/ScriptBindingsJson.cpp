#include "Scene/Components/Script/Bindings/ScriptBindingsInternal.h"

#include <add_on/scriptdictionary/scriptdictionary.h>

#include "Core/ProjectPaths.h"
#include "Utilities/MyAny.h"

namespace KashipanEngine::ScriptBindingsInternal {

namespace {

/// @brief 汎用変換（?&in/?&out）の再帰深度上限（自己参照による無限再帰を防ぐ）
constexpr int kMaxJsonConversionDepth = 16;

bool GenericToJson(asIScriptEngine *engine, const void *ref, int typeId, JSON &out, int depth);
bool JsonToGeneric(asIScriptEngine *engine, const JSON &value, void *ref, int typeId, int depth);

/// @brief ?&in で渡された値をJSONへ変換する
/// @details 対応型: プリミティブ / string / Vector2-4 / Quaternion / Json / array<対応型> / dictionary。
///          array・dictionary・Jsonはハンドルでも実体でも受け付ける
bool GenericToJson(asIScriptEngine *engine, const void *ref, int typeId, JSON &out, int depth) {
    if (!engine || !ref || depth > kMaxJsonConversionDepth) return false;

    // ハンドルで渡された場合は実体へデリファレンスする（nullハンドルはJSONのnullにする）
    if (typeId & asTYPEID_OBJHANDLE) {
        ref = *static_cast<void *const *>(ref);
        if (!ref) {
            out = nullptr;
            return true;
        }
        typeId &= ~(asTYPEID_OBJHANDLE | asTYPEID_HANDLETOCONST);
    }

    switch (typeId) {
    case asTYPEID_BOOL:   out = *static_cast<const bool *>(ref); return true;
    case asTYPEID_INT8:   out = static_cast<std::int64_t>(*static_cast<const std::int8_t *>(ref)); return true;
    case asTYPEID_INT16:  out = static_cast<std::int64_t>(*static_cast<const std::int16_t *>(ref)); return true;
    case asTYPEID_INT32:  out = static_cast<std::int64_t>(*static_cast<const std::int32_t *>(ref)); return true;
    case asTYPEID_INT64:  out = *static_cast<const std::int64_t *>(ref); return true;
    case asTYPEID_UINT8:  out = static_cast<std::uint64_t>(*static_cast<const std::uint8_t *>(ref)); return true;
    case asTYPEID_UINT16: out = static_cast<std::uint64_t>(*static_cast<const std::uint16_t *>(ref)); return true;
    case asTYPEID_UINT32: out = static_cast<std::uint64_t>(*static_cast<const std::uint32_t *>(ref)); return true;
    case asTYPEID_UINT64: out = *static_cast<const std::uint64_t *>(ref); return true;
    case asTYPEID_FLOAT:  out = *static_cast<const float *>(ref); return true;
    case asTYPEID_DOUBLE: out = *static_cast<const double *>(ref); return true;
    default: break;
    }

    if (typeId == BindingData().variables.stringTypeId) { out = *static_cast<const std::string *>(ref); return true; }
    if (typeId == BindingData().variables.vector2TypeId) { out = ToJSON(*static_cast<const Vector2 *>(ref)); return true; }
    if (typeId == BindingData().variables.vector3TypeId) { out = ToJSON(*static_cast<const Vector3 *>(ref)); return true; }
    if (typeId == BindingData().variables.vector4TypeId) { out = ToJSON(*static_cast<const Vector4 *>(ref)); return true; }
    if (typeId == BindingData().variables.quaternionTypeId) { out = ToJSON(*static_cast<const Quaternion *>(ref)); return true; }

    asITypeInfo *typeInfo = engine->GetTypeInfoById(typeId);
    if (!typeInfo || !typeInfo->GetName()) return false;
    const std::string_view typeName = typeInfo->GetName();

    if (typeName == "Json") {
        out = static_cast<const ScriptJsonValue *>(ref)->data;
        return true;
    }

    if (typeName == "array") {
        // 要素型が対応外の場合は配列全体を失敗にする
        const auto *array = static_cast<const CScriptArray *>(ref);
        const int subTypeId = array->GetElementTypeId();
        JSON jsonArray = JSON::array();
        for (asUINT i = 0; i < array->GetSize(); ++i) {
            JSON element;
            if (!GenericToJson(engine, array->At(i), subTypeId, element, depth + 1)) return false;
            jsonArray.push_back(std::move(element));
        }
        out = std::move(jsonArray);
        return true;
    }

    if (typeName == "dictionary") {
        // 辞書は動的型付けのため、変換できない型の値だけスキップしてオブジェクトを作る
        const auto *dictionary = static_cast<const CScriptDictionary *>(ref);
        JSON jsonObject = JSON::object();
        for (auto it = dictionary->begin(); it != dictionary->end(); ++it) {
            const int valueTypeId = it.GetTypeId();
            JSON element;
            if (valueTypeId == asTYPEID_INT64) {
                asINT64 v = 0;
                if (!it.GetValue(v)) continue;
                element = static_cast<std::int64_t>(v);
            } else if (valueTypeId == asTYPEID_DOUBLE) {
                double v = 0.0;
                if (!it.GetValue(v)) continue;
                element = v;
            } else if (valueTypeId == asTYPEID_BOOL) {
                bool v = false;
                if (!it.GetValue(&v, asTYPEID_BOOL)) continue;
                element = v;
            } else {
                // オブジェクト型（string/数学型/array/dictionary/Json）。
                // GetAddressOfValue は非ハンドルなら実体、ハンドルならハンドルのアドレスを返す
                if (!GenericToJson(engine, it.GetAddressOfValue(), valueTypeId, element, depth + 1)) continue;
            }
            jsonObject[it.GetKey()] = std::move(element);
        }
        out = std::move(jsonObject);
        return true;
    }

    return false;
}

/// @brief JSON配列から復元先のarray要素型を推定する（dictionaryの値として復元する場合用）
/// @return 推定できた場合はarrayの型情報、混在・空配列などで推定できない場合はnullptr
asITypeInfo *InferArrayTypeForJson(asIScriptEngine *engine, const JSON &jsonArray) {
    if (!jsonArray.is_array() || jsonArray.empty()) return nullptr;

    auto allOf = [&jsonArray](auto predicate) {
        for (const auto &element : jsonArray) {
            if (!predicate(element)) return false;
        }
        return true;
    };

    const char *decl = nullptr;
    if (allOf([](const JSON &v) { return v.is_boolean(); })) decl = "array<bool>";
    else if (allOf([](const JSON &v) { return v.is_number_integer() || v.is_number_unsigned(); })) decl = "array<int64>";
    else if (allOf([](const JSON &v) { return v.is_number(); })) decl = "array<double>";
    else if (allOf([](const JSON &v) { return v.is_string(); })) decl = "array<string>";
    else if (allOf([](const JSON &v) { return v.is_object(); })) decl = "array<dictionary@>";
    if (!decl) return nullptr;
    return engine->GetTypeInfoByDecl(decl);
}

/// @brief JSONの値を ?&out の変数へ書き戻す
/// @details 対応型はGenericToJsonと同じ。array<T>はサイズを合わせてから各要素を書き込み、
///          dictionaryは内容をクリアしてからJSONオブジェクトの値を型に応じて格納する
bool JsonToGeneric(asIScriptEngine *engine, const JSON &value, void *ref, int typeId, int depth) {
    if (!engine || !ref || depth > kMaxJsonConversionDepth) return false;

    // ハンドル変数が渡された場合は実体へ書き込む（nullハンドルはarray/dictionary/Jsonなら生成する）
    if (typeId & asTYPEID_OBJHANDLE) {
        void **handleRef = static_cast<void **>(ref);
        const int bareTypeId = typeId & ~(asTYPEID_OBJHANDLE | asTYPEID_HANDLETOCONST);
        if (*handleRef == nullptr) {
            asITypeInfo *typeInfo = engine->GetTypeInfoById(bareTypeId);
            if (!typeInfo || !typeInfo->GetName()) return false;
            const std::string_view typeName = typeInfo->GetName();
            void *created = nullptr;
            if (typeName == "array") created = CScriptArray::Create(typeInfo);
            else if (typeName == "dictionary") created = CScriptDictionary::Create(engine);
            else if (typeName == "Json") created = new ScriptJsonValue();
            if (!created) return false;
            *handleRef = created;
        }
        ref = *handleRef;
        typeId = bareTypeId;
    }

    switch (typeId) {
    case asTYPEID_BOOL:
        if (!value.is_boolean()) return false;
        *static_cast<bool *>(ref) = value.get<bool>();
        return true;
    case asTYPEID_INT8: case asTYPEID_INT16: case asTYPEID_INT32: case asTYPEID_INT64:
    case asTYPEID_UINT8: case asTYPEID_UINT16: case asTYPEID_UINT32: case asTYPEID_UINT64:
    case asTYPEID_FLOAT: case asTYPEID_DOUBLE: {
        if (!value.is_number()) return false;
        const double asDouble = value.get<double>();
        const std::int64_t asInt = value.is_number_float() ? static_cast<std::int64_t>(asDouble) : value.get<std::int64_t>();
        switch (typeId) {
        case asTYPEID_INT8:   *static_cast<std::int8_t *>(ref) = static_cast<std::int8_t>(asInt); break;
        case asTYPEID_INT16:  *static_cast<std::int16_t *>(ref) = static_cast<std::int16_t>(asInt); break;
        case asTYPEID_INT32:  *static_cast<std::int32_t *>(ref) = static_cast<std::int32_t>(asInt); break;
        case asTYPEID_INT64:  *static_cast<std::int64_t *>(ref) = asInt; break;
        case asTYPEID_UINT8:  *static_cast<std::uint8_t *>(ref) = static_cast<std::uint8_t>(asInt); break;
        case asTYPEID_UINT16: *static_cast<std::uint16_t *>(ref) = static_cast<std::uint16_t>(asInt); break;
        case asTYPEID_UINT32: *static_cast<std::uint32_t *>(ref) = static_cast<std::uint32_t>(asInt); break;
        case asTYPEID_UINT64: *static_cast<std::uint64_t *>(ref) = static_cast<std::uint64_t>(asInt); break;
        case asTYPEID_FLOAT:  *static_cast<float *>(ref) = static_cast<float>(asDouble); break;
        case asTYPEID_DOUBLE: *static_cast<double *>(ref) = asDouble; break;
        default: break;
        }
        return true;
    }
    default: break;
    }

    try {
        if (typeId == BindingData().variables.stringTypeId) {
            if (!value.is_string()) return false;
            *static_cast<std::string *>(ref) = value.get<std::string>();
            return true;
        }
        if (typeId == BindingData().variables.vector2TypeId) { *static_cast<Vector2 *>(ref) = FromJSON<Vector2>(value); return true; }
        if (typeId == BindingData().variables.vector3TypeId) { *static_cast<Vector3 *>(ref) = FromJSON<Vector3>(value); return true; }
        if (typeId == BindingData().variables.vector4TypeId) { *static_cast<Vector4 *>(ref) = FromJSON<Vector4>(value); return true; }
        if (typeId == BindingData().variables.quaternionTypeId) { *static_cast<Quaternion *>(ref) = FromJSON<Quaternion>(value); return true; }
    } catch (const std::exception &) {
        return false;
    }

    asITypeInfo *typeInfo = engine->GetTypeInfoById(typeId);
    if (!typeInfo || !typeInfo->GetName()) return false;
    const std::string_view typeName = typeInfo->GetName();

    if (typeName == "Json") {
        static_cast<ScriptJsonValue *>(ref)->data = value;
        return true;
    }

    if (typeName == "array") {
        if (!value.is_array()) return false;
        auto *array = static_cast<CScriptArray *>(ref);
        const int subTypeId = array->GetElementTypeId();
        array->Resize(static_cast<asUINT>(value.size()));
        for (asUINT i = 0; i < array->GetSize(); ++i) {
            if (!JsonToGeneric(engine, value[i], array->At(i), subTypeId, depth + 1)) return false;
        }
        return true;
    }

    if (typeName == "dictionary") {
        if (!value.is_object()) return false;
        auto *dictionary = static_cast<CScriptDictionary *>(ref);
        dictionary->DeleteAll();
        const int dictionaryTypeId = typeInfo->GetTypeId();
        for (auto it = value.begin(); it != value.end(); ++it) {
            const JSON &element = it.value();
            if (element.is_boolean()) {
                bool v = element.get<bool>();
                dictionary->Set(it.key(), &v, asTYPEID_BOOL);
            } else if (element.is_number_integer() || element.is_number_unsigned()) {
                const asINT64 v = element.get<std::int64_t>();
                dictionary->Set(it.key(), v);
            } else if (element.is_number_float()) {
                const double v = element.get<double>();
                dictionary->Set(it.key(), v);
            } else if (element.is_string()) {
                std::string v = element.get<std::string>();
                dictionary->Set(it.key(), &v, BindingData().variables.stringTypeId);
            } else if (element.is_object()) {
                // ネストしたオブジェクトは辞書として復元する
                // （数学型として保存されたものも辞書になる点に注意。Setはハンドルをaddrefするため生成分を手放す）
                CScriptDictionary *child = CScriptDictionary::Create(engine);
                if (child) {
                    if (JsonToGeneric(engine, element, child, dictionaryTypeId, depth + 1)) {
                        void *handle = child;
                        dictionary->Set(it.key(), &handle, dictionaryTypeId | asTYPEID_OBJHANDLE);
                    }
                    child->Release();
                }
            } else if (element.is_array()) {
                // 要素型を推定できた配列のみ復元する（混在型・空配列はスキップ）
                asITypeInfo *arrayType = InferArrayTypeForJson(engine, element);
                if (arrayType) {
                    CScriptArray *child = CScriptArray::Create(arrayType);
                    if (child) {
                        if (JsonToGeneric(engine, element, child, arrayType->GetTypeId(), depth + 1)) {
                            void *handle = child;
                            dictionary->Set(it.key(), &handle, arrayType->GetTypeId() | asTYPEID_OBJHANDLE);
                        }
                        child->Release();
                    }
                }
            }
            // nullはスキップ（dictionaryにnullの表現が無いため）
        }
        return true;
    }

    return false;
}

} // namespace

/// @brief std::stringの配列から array<string>@ を構築する（Json::GetKeys用）
CScriptArray *MakeStringArray(const std::vector<std::string> &values) {
    asIScriptContext *context = asGetActiveContext();
    asIScriptEngine *engine = context ? context->GetEngine() : nullptr;
    if (!engine) return nullptr;

    asITypeInfo *arrayType = engine->GetTypeInfoByDecl("array<string>");
    if (!arrayType) return nullptr;

    CScriptArray *array = CScriptArray::Create(arrayType, static_cast<asUINT>(values.size()));
    if (!array) return nullptr;
    for (asUINT i = 0; i < values.size(); ++i) {
        array->SetValue(i, const_cast<std::string *>(&values[i]));
    }
    return array;
}

/// @brief array<string>@ からstd::vector<std::string>へ変換する（CameraRenderer::SetBindVariableNames用）
std::vector<std::string> StringArrayToVector(CScriptArray *array) {
    std::vector<std::string> result;
    if (!array) return result;
    result.reserve(array->GetSize());
    for (asUINT i = 0; i < array->GetSize(); ++i) {
        result.push_back(*static_cast<const std::string *>(array->At(i)));
    }
    return result;
}

/// @brief Json型（参照型）とファイル入出力のグローバル関数を登録する
void RegisterJsonBindings(asIScriptEngine *engine) {
    asbind20::ref_class<ScriptJsonValue>(engine, "Json")
        .default_factory()
        .addref(&ScriptJsonValue::AddRef)
        .release(&ScriptJsonValue::Release)
        // 型判定
        .method("bool IsNull() const", [](const ScriptJsonValue &j) -> bool { return j.data.is_null(); })
        .method("bool IsObject() const", [](const ScriptJsonValue &j) -> bool { return j.data.is_object(); })
        .method("bool IsArray() const", [](const ScriptJsonValue &j) -> bool { return j.data.is_array(); })
        .method("bool IsString() const", [](const ScriptJsonValue &j) -> bool { return j.data.is_string(); })
        .method("bool IsNumber() const", [](const ScriptJsonValue &j) -> bool { return j.data.is_number(); })
        .method("bool IsBool() const", [](const ScriptJsonValue &j) -> bool { return j.data.is_boolean(); })
        // オブジェクト操作
        .method("bool Has(const string &in key) const", [](const ScriptJsonValue &j, const std::string &key) -> bool {
            return j.data.is_object() && j.data.contains(key);
        })
        .method("bool Remove(const string &in key)", [](ScriptJsonValue &j, const std::string &key) -> bool {
            if (!j.data.is_object()) return false;
            return j.data.erase(key) > 0;
        })
        .method("void Clear()", [](ScriptJsonValue &j) { j.data = JSON(); })
        .method("array<string>@ GetKeys() const", [](const ScriptJsonValue &j) -> CScriptArray * {
            std::vector<std::string> keys;
            if (j.data.is_object()) {
                for (auto it = j.data.begin(); it != j.data.end(); ++it) keys.push_back(it.key());
            }
            return MakeStringArray(keys);
        })
        // 値の設定（オブジェクトのキーへ設定。null状態から呼ぶとオブジェクトになる）
        .method("void SetBool(const string &in key, bool value)", [](ScriptJsonValue &j, const std::string &key, bool v) {
            try { j.data[key] = v; } catch (const std::exception &) {}
        })
        .method("void SetInt(const string &in key, int64 value)", [](ScriptJsonValue &j, const std::string &key, std::int64_t v) {
            try { j.data[key] = v; } catch (const std::exception &) {}
        })
        .method("void SetFloat(const string &in key, double value)", [](ScriptJsonValue &j, const std::string &key, double v) {
            try { j.data[key] = v; } catch (const std::exception &) {}
        })
        .method("void SetString(const string &in key, const string &in value)", [](ScriptJsonValue &j, const std::string &key, const std::string &v) {
            try { j.data[key] = v; } catch (const std::exception &) {}
        })
        .method("void SetVector2(const string &in key, const Vector2 &in value)", [](ScriptJsonValue &j, const std::string &key, const Vector2 &v) {
            try { j.data[key] = ToJSON(v); } catch (const std::exception &) {}
        })
        .method("void SetVector3(const string &in key, const Vector3 &in value)", [](ScriptJsonValue &j, const std::string &key, const Vector3 &v) {
            try { j.data[key] = ToJSON(v); } catch (const std::exception &) {}
        })
        .method("void SetVector4(const string &in key, const Vector4 &in value)", [](ScriptJsonValue &j, const std::string &key, const Vector4 &v) {
            try { j.data[key] = ToJSON(v); } catch (const std::exception &) {}
        })
        .method("void SetQuaternion(const string &in key, const Quaternion &in value)", [](ScriptJsonValue &j, const std::string &key, const Quaternion &v) {
            try { j.data[key] = ToJSON(v); } catch (const std::exception &) {}
        })
        .method("void SetJson(const string &in key, const Json &in value)", [](ScriptJsonValue &j, const std::string &key, const ScriptJsonValue &v) {
            try { j.data[key] = v.data; } catch (const std::exception &) {}
        })
        .method("void SetNull(const string &in key)", [](ScriptJsonValue &j, const std::string &key) {
            try { j.data[key] = nullptr; } catch (const std::exception &) {}
        })
        // 汎用のSet/Get（array<T>・dictionaryを含む全対応型を型に応じて変換する）
        .method("bool Set(const string &in key, const ?&in value)", [](ScriptJsonValue &j, const std::string &key, void *ref, int typeId) -> bool {
            asIScriptContext *context = asGetActiveContext();
            if (!context) return false;
            JSON converted;
            if (!GenericToJson(context->GetEngine(), ref, typeId, converted, 0)) return false;
            try { j.data[key] = std::move(converted); } catch (const std::exception &) { return false; }
            return true;
        })
        .method("bool Get(const string &in key, ?&out value) const", [](const ScriptJsonValue &j, const std::string &key, void *ref, int typeId) -> bool {
            if (!j.data.is_object() || !j.data.contains(key)) return false;
            asIScriptContext *context = asGetActiveContext();
            if (!context) return false;
            try { return JsonToGeneric(context->GetEngine(), j.data[key], ref, typeId, 0); } catch (const std::exception &) { return false; }
        })
        // 値の取得（キーが無い/型が合わない場合はデフォルト値を返す）
        .method("bool GetBool(const string &in key, bool defaultValue = false) const", [](const ScriptJsonValue &j, const std::string &key, bool def) -> bool {
            if (j.data.is_object() && j.data.contains(key) && j.data[key].is_boolean()) return j.data[key].get<bool>();
            return def;
        })
        .method("int64 GetInt(const string &in key, int64 defaultValue = 0) const", [](const ScriptJsonValue &j, const std::string &key, std::int64_t def) -> std::int64_t {
            if (j.data.is_object() && j.data.contains(key) && j.data[key].is_number()) return j.data[key].get<std::int64_t>();
            return def;
        })
        .method("double GetFloat(const string &in key, double defaultValue = 0) const", [](const ScriptJsonValue &j, const std::string &key, double def) -> double {
            if (j.data.is_object() && j.data.contains(key) && j.data[key].is_number()) return j.data[key].get<double>();
            return def;
        })
        .method("string GetString(const string &in key, const string &in defaultValue = \"\") const", [](const ScriptJsonValue &j, const std::string &key, const std::string &def) -> std::string {
            if (j.data.is_object() && j.data.contains(key) && j.data[key].is_string()) return j.data[key].get<std::string>();
            return def;
        })
        .method("Vector2 GetVector2(const string &in key, const Vector2 &in defaultValue = Vector2()) const", [](const ScriptJsonValue &j, const std::string &key, const Vector2 &def) -> Vector2 {
            try { if (j.data.is_object() && j.data.contains(key)) return FromJSON<Vector2>(j.data[key]); } catch (const std::exception &) {}
            return def;
        })
        .method("Vector3 GetVector3(const string &in key, const Vector3 &in defaultValue = Vector3()) const", [](const ScriptJsonValue &j, const std::string &key, const Vector3 &def) -> Vector3 {
            try { if (j.data.is_object() && j.data.contains(key)) return FromJSON<Vector3>(j.data[key]); } catch (const std::exception &) {}
            return def;
        })
        .method("Vector4 GetVector4(const string &in key, const Vector4 &in defaultValue = Vector4()) const", [](const ScriptJsonValue &j, const std::string &key, const Vector4 &def) -> Vector4 {
            try { if (j.data.is_object() && j.data.contains(key)) return FromJSON<Vector4>(j.data[key]); } catch (const std::exception &) {}
            return def;
        })
        .method("Quaternion GetQuaternion(const string &in key, const Quaternion &in defaultValue = Quaternion()) const", [](const ScriptJsonValue &j, const std::string &key, const Quaternion &def) -> Quaternion {
            try { if (j.data.is_object() && j.data.contains(key)) return FromJSON<Quaternion>(j.data[key]); } catch (const std::exception &) {}
            return def;
        })
        .method("Json@ GetJson(const string &in key) const", [](const ScriptJsonValue &j, const std::string &key) -> ScriptJsonValue * {
            if (!j.data.is_object() || !j.data.contains(key)) return nullptr;
            return new ScriptJsonValue(j.data[key]);
        })
        // 配列操作（null状態からPushすると配列になる）
        .method("uint Size() const", [](const ScriptJsonValue &j) -> asUINT { return static_cast<asUINT>(j.data.size()); })
        .method("Json@ At(uint index) const", [](const ScriptJsonValue &j, asUINT index) -> ScriptJsonValue * {
            if (!j.data.is_array() || index >= j.data.size()) return nullptr;
            return new ScriptJsonValue(j.data[index]);
        })
        .method("void PushBool(bool value)", [](ScriptJsonValue &j, bool v) {
            try { j.data.push_back(v); } catch (const std::exception &) {}
        })
        .method("void PushInt(int64 value)", [](ScriptJsonValue &j, std::int64_t v) {
            try { j.data.push_back(v); } catch (const std::exception &) {}
        })
        .method("void PushFloat(double value)", [](ScriptJsonValue &j, double v) {
            try { j.data.push_back(v); } catch (const std::exception &) {}
        })
        .method("void PushString(const string &in value)", [](ScriptJsonValue &j, const std::string &v) {
            try { j.data.push_back(v); } catch (const std::exception &) {}
        })
        .method("void PushJson(const Json &in value)", [](ScriptJsonValue &j, const ScriptJsonValue &v) {
            try { j.data.push_back(v.data); } catch (const std::exception &) {}
        })
        // 汎用のPush（array<T>・dictionaryを含む全対応型を型に応じて変換して配列へ追加する）
        .method("bool Push(const ?&in value)", [](ScriptJsonValue &j, void *ref, int typeId) -> bool {
            asIScriptContext *context = asGetActiveContext();
            if (!context) return false;
            JSON converted;
            if (!GenericToJson(context->GetEngine(), ref, typeId, converted, 0)) return false;
            try { j.data.push_back(std::move(converted)); } catch (const std::exception &) { return false; }
            return true;
        })
        // 直接値の取得（this自身が数値・文字列等の場合。Atで取り出した配列要素向け）
        .method("bool AsBool(bool defaultValue = false) const", [](const ScriptJsonValue &j, bool def) -> bool {
            return j.data.is_boolean() ? j.data.get<bool>() : def;
        })
        .method("int64 AsInt(int64 defaultValue = 0) const", [](const ScriptJsonValue &j, std::int64_t def) -> std::int64_t {
            return j.data.is_number() ? j.data.get<std::int64_t>() : def;
        })
        .method("double AsFloat(double defaultValue = 0) const", [](const ScriptJsonValue &j, double def) -> double {
            return j.data.is_number() ? j.data.get<double>() : def;
        })
        .method("string AsString(const string &in defaultValue = \"\") const", [](const ScriptJsonValue &j, const std::string &def) -> std::string {
            return j.data.is_string() ? j.data.get<std::string>() : def;
        })
        // 文字列化・パース
        .method("string ToString(int indent = -1) const", [](const ScriptJsonValue &j, int indent) -> std::string {
            return j.data.dump(indent, ' ', false, JSON::error_handler_t::replace);
        })
        .method("bool Parse(const string &in text)", [](ScriptJsonValue &j, const std::string &text) -> bool {
            j.data = JSON::parse(text, nullptr, false);
            if (j.data.is_discarded()) {
                j.data = JSON();
                return false;
            }
            return true;
        });

    asbind20::global(engine)
        .function("Json@ LoadJsonFile(const string &in path)", [](const std::string &path) -> ScriptJsonValue * {
            JSON data = LoadJSON(ProjectPaths::ToPhysical(path));
            if (data.is_discarded()) return nullptr;
            return new ScriptJsonValue(std::move(data));
        })
        .function("bool SaveJsonFile(const string &in path, const Json &in data, int indent = 4)", [](const std::string &path, const ScriptJsonValue &data, int indent) -> bool {
            return SaveJSON(data.data, ProjectPaths::ToPhysical(path), indent);
        });
}

} // namespace KashipanEngine::ScriptBindingsInternal
