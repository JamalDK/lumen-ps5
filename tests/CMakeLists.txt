# SPDX-License-Identifier: GPL-3.0-or-later
add_executable(lumen_tests test_lumen.cpp test_shell.cpp)
target_include_directories(lumen_tests PRIVATE "${CMAKE_SOURCE_DIR}/tests/shell")
target_link_libraries(lumen_tests PRIVATE prosperoweb::shell lumen::downloads prosperoweb_warnings)
add_test(NAME lumen COMMAND lumen_tests)
find_program(NODE_EXECUTABLE node)
if(NODE_EXECUTABLE)
  add_test(NAME lumen.downloads COMMAND "${NODE_EXECUTABLE}"
           "${CMAKE_CURRENT_SOURCE_DIR}/test_downloads.js" $<TARGET_FILE:lumen_tests>)
endif()
