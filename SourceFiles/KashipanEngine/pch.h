#pragma once

// プリコンパイル済みヘッダー
// 多くの翻訳単位から参照される重いヘッダー（標準ライブラリ・Windows/DirectX・外部ライブラリ）をまとめる。
// 頻繁に書き換わるエンジン側のヘッダーはここに入れないこと（変更のたびに全ファイルが再コンパイルされるため）。

#include "Debug/Logger.h"

// 標準ライブラリ
#include <algorithm>
#include <any>
#include <array>
#include <atomic>
#include <bitset>
#include <cassert>
#include <charconv>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <functional>
#include <iostream>
#include <limits>
#include <map>
#include <memory>
#include <mutex>
#include <optional>
#include <random>
#include <shared_mutex>
#include <source_location>
#include <sstream>
#include <stdexcept>
#include <string>
#include <string_view>
#include <tuple>
#include <type_traits>
#include <typeindex>
#include <unordered_map>
#include <unordered_set>
#include <utility>
#include <variant>
#include <vector>

// Windows / DirectX
#include <Windows.h>
#include <wrl.h>
#include <d3d12.h>
#include <dxgi1_6.h>
#include <DirectXMath.h>

// 外部ライブラリ
#include <json.hpp>
#include <DirectXTex.h>
#include <imgui.h>
#include <imgui_stdlib.h>
#include <reactphysics3d/reactphysics3d.h>
#include <box2d/box2d.h>
#include <angelscript.h>
