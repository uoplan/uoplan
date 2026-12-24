fn main() {
    println!("cargo:rerun-if-changed=proto/cli.proto");
    let files = protox::compile(["proto/cli.proto"], ["proto"]).expect("cli.proto should compile");
    prost_build::Config::new()
        .compile_fds(files)
        .expect("generating Rust from cli.proto should work");
}
