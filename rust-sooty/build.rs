fn main() {
    println!("cargo:rerun-if-changed=assets/icons/app_icon.ico");
    println!("cargo:rerun-if-changed=assets/icons/app_icon.png");

    #[cfg(windows)]
    {
        let mut res = winresource::WindowsResource::new();
        res.set_icon("assets/icons/app_icon.ico");
        res.set("ProductName", "optimal acuity");
        res.set(
            "FileDescription",
            "optimal acuity — Local-first visual asset manager",
        );
        res.set("InternalName", "optimal-acuity");
        res.set("OriginalFilename", "optimal-acuity.exe");
        res.compile()
            .expect("Failed to embed Windows application icon");
    }
}
