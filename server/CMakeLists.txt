cmake_minimum_required(VERSION 3.16)
project(ocgcore-server LANGUAGES CXX C)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# YGOCore source files
file(GLOB OCGCORE_SOURCES
    "${CMAKE_SOURCE_DIR}/../core/*.cpp"
    "${CMAKE_SOURCE_DIR}/../core/*.c"
)

# Lua 5.3 sources
file(GLOB LUA_SOURCES
    "${CMAKE_SOURCE_DIR}/../core/lua/src/*.c"
)

# Compile Lua as C++ to avoid longjmp UB
set_source_files_properties(${LUA_SOURCES} PROPERTIES LANGUAGE CXX)

# Build as shared library for FFI / subprocess usage
add_library(ocgcore SHARED ${OCGCORE_SOURCES} ${LUA_SOURCES})

target_include_directories(ocgcore PRIVATE
    ${CMAKE_SOURCE_DIR}/../core
    ${CMAKE_SOURCE_DIR}/../core/lua/src
)

target_compile_options(ocgcore PRIVATE -O2 -fPIC)

set_target_properties(ocgcore PROPERTIES
    OUTPUT_NAME "ocgcore"
    LIBRARY_OUTPUT_DIRECTORY "${CMAKE_SOURCE_DIR}/build"
)
