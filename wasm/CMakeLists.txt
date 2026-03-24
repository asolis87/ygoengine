cmake_minimum_required(VERSION 3.16)
project(ocgcore-wasm LANGUAGES CXX C)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# YGOCore source files from vendored submodule
file(GLOB OCGCORE_SOURCES
    "${CMAKE_SOURCE_DIR}/../core/*.cpp"
    "${CMAKE_SOURCE_DIR}/../core/*.c"
)

# Lua sources (bundled with ygopro-core)
# Exclude onelua.c (unity build file that #includes all other .c files)
# and lua.c (standalone interpreter main — not needed for embedded use)
file(GLOB LUA_SOURCES
    "${CMAKE_SOURCE_DIR}/../core/lua/src/*.c"
)
list(FILTER LUA_SOURCES EXCLUDE REGEX "onelua\\.c$")
list(FILTER LUA_SOURCES EXCLUDE REGEX "lua\\.c$")
list(FILTER LUA_SOURCES EXCLUDE REGEX "ltests\\.c$")

# Compile Lua as C++ to avoid longjmp/exception UB
set_source_files_properties(${LUA_SOURCES} PROPERTIES LANGUAGE CXX)

add_executable(ocgcore ${OCGCORE_SOURCES} ${LUA_SOURCES})

target_include_directories(ocgcore PRIVATE
    ${CMAKE_SOURCE_DIR}/../core
    ${CMAKE_SOURCE_DIR}/../core/lua/src
)

# Emscripten-specific flags
if(EMSCRIPTEN)
    set(EXPORTED_FUNCTIONS
        "_OCG_CreateDuel"
        "_OCG_DestroyDuel"
        "_OCG_DuelNewCard"
        "_OCG_StartDuel"
        "_OCG_DuelProcess"
        "_OCG_DuelGetMessage"
        "_OCG_DuelSetResponse"
        "_OCG_LoadScript"
        "_malloc"
        "_free"
    )

    # Join exported functions into comma-separated string
    string(JOIN "," EXPORTED_FUNCS_STR ${EXPORTED_FUNCTIONS})

    target_link_options(ocgcore PRIVATE
        # Module type
        "-sMODULARIZE=1"
        "-sEXPORT_NAME=createOcgCoreModule"

        # Exported C functions
        "-sEXPORTED_FUNCTIONS=[${EXPORTED_FUNCS_STR}]"

        # Exported runtime methods for callback bridging
        "-sEXPORTED_RUNTIME_METHODS=ccall,cwrap,addFunction,removeFunction,UTF8ToString,stringToUTF8,lengthBytesUTF8"

        # Allow dynamic function table growth (for addFunction callbacks)
        "-sALLOW_TABLE_GROWTH=1"

        # Memory
        "-sALLOW_MEMORY_GROWTH=1"
        "-sINITIAL_MEMORY=67108864"

        # Asyncify for blocking ScriptReader callback
        "-sASYNCIFY=1"
        "-sASYNCIFY_STACK_SIZE=65536"

        # Output
        "--no-entry"
    )

    # Optimization
    target_compile_options(ocgcore PRIVATE -O2)

    # Output filename
    set_target_properties(ocgcore PROPERTIES
        OUTPUT_NAME "ocgcore"
        SUFFIX ".js"
        RUNTIME_OUTPUT_DIRECTORY "${CMAKE_SOURCE_DIR}/dist"
    )
endif()
