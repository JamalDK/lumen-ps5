# SPDX-License-Identifier: GPL-3.0-or-later
# Lumen: a TV browser for a jailbroken PS5 / PS5 Pro.
#
#   cmake -S . -B build
#   cmake --build build --target check     unit tests on the PC
#   cmake --build build --target preview   the browser in a PC window
#   cmake --build build --target eboot     dist/: eboot.bin and eboot.elf
#
# The heavy part, WebKit, builds once; later runs only rebuild what changed.
cmake_minimum_required(VERSION 3.20)
project(lumen LANGUAGES C CXX)

set(LUMEN_ENGINE_DIR "${CMAKE_SOURCE_DIR}/build/engine" CACHE PATH "Assembled engine tree")
set(PS5_PAYLOAD_SDK "/opt/ps5-payload-sdk" CACHE PATH "ps5-payload-sdk with the pacbrew libraries")
cmake_host_system_information(RESULT _cores QUERY NUMBER_OF_LOGICAL_CORES)
set(LUMEN_JOBS "${_cores}" CACHE STRING "Parallel jobs")

add_custom_target(prepare
  COMMAND "${CMAKE_SOURCE_DIR}/scripts/prepare.sh" "${LUMEN_ENGINE_DIR}"
  USES_TERMINAL VERBATIM)

set(_host "${LUMEN_ENGINE_DIR}/build-host")
add_custom_target(check
  COMMAND "${CMAKE_COMMAND}" -S "${LUMEN_ENGINE_DIR}" -B "${_host}" -DPROSPEROWEB_BUILD_TESTS=ON
  COMMAND "${CMAKE_COMMAND}" --build "${_host}" -j "${LUMEN_JOBS}"
  COMMAND "${CMAKE_CTEST_COMMAND}" --test-dir "${_host}" --output-on-failure
  DEPENDS prepare USES_TERMINAL VERBATIM)

set(_gtk "${LUMEN_ENGINE_DIR}/build-gtk")
add_custom_target(preview
  COMMAND "${CMAKE_COMMAND}" -S "${LUMEN_ENGINE_DIR}" -B "${_gtk}" -DPROSPEROWEB_FRONTEND=host-gtk -DPROSPEROWEB_BUILD_TESTS=OFF
  COMMAND "${CMAKE_COMMAND}" --build "${_gtk}" -j "${LUMEN_JOBS}" --target prosperoweb-host
  COMMAND "${_gtk}/src/frontend/host-gtk/prosperoweb-host" --profile "${CMAKE_BINARY_DIR}/preview"
          --config "${CMAKE_SOURCE_DIR}/config.json" --downloads-dir "${CMAKE_BINARY_DIR}/preview/downloads"
  DEPENDS prepare USES_TERMINAL VERBATIM)

add_custom_target(eboot
  COMMAND "${CMAKE_COMMAND}" -E env "PS5_PAYLOAD_SDK=${PS5_PAYLOAD_SDK}" "JOBS=${LUMEN_JOBS}"
          "${CMAKE_SOURCE_DIR}/scripts/build-ps5.sh" "${LUMEN_ENGINE_DIR}"
  DEPENDS prepare USES_TERMINAL VERBATIM)
