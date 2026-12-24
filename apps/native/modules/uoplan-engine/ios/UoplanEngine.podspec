Pod::Spec.new do |s|
  s.name           = 'UoplanEngine'
  s.version        = '1.0.0'
  s.summary        = 'The uoplan timetable engine'
  s.author         = 'uoplan'
  s.homepage       = 'https://github.com/uoplan/uoplan'
  s.license        = { :type => 'MIT' }
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/uoplan/uoplan.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  # Made by `pnpm build:engine-native-ffi`.
  s.vendored_frameworks = 'UoplanEngine.xcframework'

  s.source_files = '*.{h,m,swift}'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
