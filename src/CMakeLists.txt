# SPDX-License-Identifier: GPL-3.0-or-later
# Lumen's own code. scripts/prepare.sh copies this folder into the engine tree
# as src/lumen, and patches/ adds it to the engine's build.
add_library(lumen_core STATIC config.cpp policy.cpp strings.cpp)
add_library(lumen::core ALIAS lumen_core)
target_include_directories(lumen_core PUBLIC "${CMAKE_CURRENT_SOURCE_DIR}/include")
target_include_directories(lumen_core SYSTEM PUBLIC "${PROSPEROWEB_THIRD_PARTY_DIR}")
target_compile_features(lumen_core PUBLIC cxx_std_20)
target_link_libraries(lumen_core PRIVATE prosperoweb_warnings)

# libcurl: from WebKit's own link line on the PS5, from the system on a PC.
add_library(lumen_downloads STATIC downloads.cpp)
add_library(lumen::downloads ALIAS lumen_downloads)
target_include_directories(lumen_downloads PUBLIC "${CMAKE_CURRENT_SOURCE_DIR}/include")
target_compile_features(lumen_downloads PUBLIC cxx_std_20)
target_link_libraries(lumen_downloads PRIVATE prosperoweb_warnings)
if(PS5)
  target_include_directories(lumen_downloads SYSTEM PRIVATE
    "${PS5_PAYLOAD_SDK}/target/user/homebrew/include")
else()
  find_package(CURL REQUIRED)
  find_package(Threads REQUIRED)
  target_link_libraries(lumen_downloads PUBLIC CURL::libcurl Threads::Threads)
endif()
