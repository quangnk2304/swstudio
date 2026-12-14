# Creates <Base>-<flavor> build configurations and a shared scheme per flavor
# in the Flutter iOS project. Idempotent. Called by tool/sync_flavors.dart.
#
# Usage: ruby tool/ios/setup_flavors.rb path/to/Runner.xcodeproj dev stg prod

begin
  require 'xcodeproj'
rescue LoadError
  # CocoaPods (Homebrew) ships xcodeproj in its own gem dir.
  Dir.glob('/opt/homebrew/Cellar/cocoapods/*/libexec').each { |d| Gem.paths = { 'GEM_PATH' => d } }
  begin
    require 'xcodeproj'
  rescue LoadError
    abort 'Missing Ruby gem xcodeproj. Run: gem install xcodeproj'
  end
end

project_path, *flavors = ARGV
abort 'usage: setup_flavors.rb <Runner.xcodeproj> <flavor>...' if flavors.empty?

BASES = { 'Debug' => :debug, 'Release' => :release, 'Profile' => :release }.freeze
project = Xcodeproj::Project.open(project_path)
runner = project.targets.find { |t| t.name == 'Runner' } or abort 'Runner target not found'
flutter_group = project.main_group['Flutter'] or abort 'Flutter group not found'

def copy_config(list_owner, base_name, name, type)
  existing = list_owner.build_configurations.find { |c| c.name == name }
  return existing if existing
  base = list_owner.build_configurations.find { |c| c.name == base_name } or abort "#{base_name} missing"
  config = list_owner.add_build_configuration(name, type)
  config.build_settings = Marshal.load(Marshal.dump(base.build_settings))
  config.base_configuration_reference = base.base_configuration_reference
  config
end

BASES.each do |base, type|
  flavors.each do |flavor|
    name = "#{base}-#{flavor}"
    # The Flutter group has no path of its own; refs are 'Flutter/<file>'.
    file_path = "Flutter/#{name}.xcconfig"
    ref = flutter_group.files.find { |f| [file_path, File.basename(file_path)].include?(f.path) } ||
          flutter_group.new_reference(file_path)
    ref.path = file_path
    ref.name = File.basename(file_path)

    copy_config(project, base, name, type)
    project.targets.each do |target|
      config = copy_config(target, base, name, type)
      next unless target == runner
      config.base_configuration_reference = ref
      # Comes from Flavors/<flavor>.xcconfig instead.
      config.build_settings.delete('PRODUCT_BUNDLE_IDENTIFIER')
    end
  end
end
project.save

schemes_dir = File.join(project_path, 'xcshareddata', 'xcschemes')
template = File.read(File.join(schemes_dir, 'Runner.xcscheme'))
flavors.each do |flavor|
  scheme = template.gsub(/buildConfiguration = "(Debug|Release|Profile)"/) do
    %(buildConfiguration = "#{Regexp.last_match(1)}-#{flavor}")
  end
  File.write(File.join(schemes_dir, "#{flavor}.xcscheme"), scheme)
end
puts "Xcode configured for flavors: #{flavors.join(', ')}"
