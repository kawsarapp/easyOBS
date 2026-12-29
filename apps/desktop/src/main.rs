#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::{Child, Command};
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use std::thread;
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    Manager,
};

struct EngineSupervisor {
    child: Mutex<Option<Child>>,
    stopping: AtomicBool,
}

impl EngineSupervisor {
    fn spawn_watchdog() -> Child {
        let mut cmd = Command::new("node");
        cmd.arg("apps/server/dist/watchdog.js")
            .env("KAWSAR_EASYOBS_WATCHDOG", "1")
            .env("EASYOBS_PORT", "4780");
        cmd.spawn()
            .expect("Failed to launch easyOBS Node.js broadcast watchdog")
    }

    fn start_background(self: &Arc<Self>) {
        let sup = Arc::clone(self);
        thread::spawn(move || {
            while !sup.stopping.load(Ordering::SeqCst) {
                let mut child = Self::spawn_watchdog();
                let _ = child.wait();
                if sup.stopping.load(Ordering::SeqCst) {
                    break;
                }
                thread::sleep(Duration::from_secs(2));
            }
        });
    }

    fn shutdown(&self) {
        self.stopping.store(true, Ordering::SeqCst);
        if let Ok(mut guard) = self.child.lock() {
            if let Some(mut c) = guard.take() {
                let _ = c.kill();
            }
        }
    }
}

fn launch_obs_studio() {
    #[cfg(target_os = "windows")]
    {
        let _ = Command::new("cmd")
            .args(["/C", "start", "", "obs64.exe"])
            .spawn();
    }
    #[cfg(target_os = "linux")]
    {
        if Command::new("obs").spawn().is_err() {
            let _ = Command::new("flatpak")
                .args(["run", "com.obsproject.Studio"])
                .spawn();
        }
    }
}

fn main() {
    let supervisor = Arc::new(EngineSupervisor {
        child: Mutex::new(None),
        stopping: AtomicBool::new(false),
    });
    supervisor.start_background();

    let sup_for_exit = Arc::clone(&supervisor);

    tauri::Builder::default()
        .setup(move |app| {
            let open_item =
                MenuItem::with_id(app, "open_studio", "Open easyOBS Studio", true, None::<&str>)?;
            let obs_item =
                MenuItem::with_id(app, "launch_obs", "Launch OBS Studio", true, None::<&str>)?;
            let quit_item =
                MenuItem::with_id(app, "quit", "Quit easyOBS", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_item, &obs_item, &quit_item])?;

            let _tray = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("easyOBS v1.0.0 — Broadcast Studio by Kawsar")
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "open_studio" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                    }
                    "launch_obs" => launch_obs_studio(),
                    "quit" => {
                        sup_for_exit.shutdown();
                        app.exit(0);
                    }
                    _ => {}
                })
                .build(app)?;

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running easyOBS desktop shell");
}
