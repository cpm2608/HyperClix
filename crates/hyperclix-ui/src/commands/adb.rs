//! Optional ADB tools module for per-user app management (hide/disable, uninstall, restore).
//!
//! Only used when the user explicitly opens the ADB Tools tab. Core HyperClix features
//! (mirroring, MiShare, clipboard, calling, camera) never require ADB or Developer Mode.

use serde::Serialize;
use std::collections::BTreeSet;
use tokio::process::Command;

#[derive(Clone, Debug, Serialize)]
pub struct AdbDeviceDto {
    pub serial: String,
    pub state: String,
}

#[derive(Clone, Debug, Serialize)]
pub struct AdbStatusDto {
    pub available: bool,
    pub devices: Vec<AdbDeviceDto>,
}

#[derive(Clone, Debug, Serialize)]
pub struct AdbPackageDto {
    pub package: String,
    pub state: String,
}

fn is_valid_package(pkg: &str) -> bool {
    !pkg.is_empty()
        && pkg.len() <= 200
        && pkg
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b'-'))
}

async fn run_adb(args: &[&str]) -> Result<String, String> {
    let output = Command::new("adb")
        .args(args)
        .output()
        .await
        .map_err(|err| format!("failed to run adb: {err}"))?;
    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_owned();
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_owned();
    if !output.status.success() {
        let msg = if !stderr.is_empty() {
            stderr
        } else if !stdout.is_empty() {
            stdout
        } else {
            format!("adb exited with code {:?}", output.status.code())
        };
        return Err(msg);
    }
    Ok(stdout)
}

fn parse_package_list(stdout: &str) -> BTreeSet<String> {
    stdout
        .lines()
        .filter_map(|line| line.trim().strip_prefix("package:"))
        .map(|p| p.trim().to_owned())
        .filter(|p| !p.is_empty())
        .collect()
}

fn normalize_wifi_target(addr: &str) -> Result<String, String> {
    let trimmed = addr.trim();
    if trimmed.is_empty() || trimmed.contains(char::is_whitespace) {
        return Err("invalid IP or host:port".into());
    }
    if trimmed.contains(':') {
        Ok(trimmed.to_owned())
    } else {
        Ok(format!("{trimmed}:5555"))
    }
}

#[tauri::command]
pub(crate) async fn adb_status() -> Result<AdbStatusDto, String> {
    let available = Command::new("adb")
        .arg("version")
        .output()
        .await
        .is_ok_and(|o| o.status.success());
    if !available {
        return Ok(AdbStatusDto {
            available: false,
            devices: Vec::new(),
        });
    }
    let out = run_adb(&["devices"]).await?;
    let devices = out
        .lines()
        .skip(1)
        .filter_map(|line| {
            let mut parts = line.split_whitespace();
            let serial = parts.next()?.to_owned();
            let state = parts.next()?.to_owned();
            Some(AdbDeviceDto { serial, state })
        })
        .collect();
    Ok(AdbStatusDto { available, devices })
}

#[tauri::command]
pub(crate) async fn adb_pair_wifi(addr: String, code: String) -> Result<String, String> {
    let target = addr.trim();
    let pairing_code = code.trim();
    if target.is_empty() || pairing_code.is_empty() {
        return Err("pairing address and code are required".into());
    }
    run_adb(&["pair", target, pairing_code]).await
}

#[tauri::command]
pub(crate) async fn adb_connect_wifi(addr: String) -> Result<String, String> {
    let target = normalize_wifi_target(&addr)?;
    let out = run_adb(&["connect", &target]).await?;
    if out.to_ascii_lowercase().contains("failed")
        || out.to_ascii_lowercase().contains("unable")
        || out.to_ascii_lowercase().contains("cannot")
    {
        return Err(out);
    }
    Ok(out)
}

#[tauri::command]
pub(crate) async fn adb_disconnect_wifi(addr: String) -> Result<String, String> {
    let trimmed = addr.trim();
    if trimmed.is_empty() {
        run_adb(&["disconnect"]).await
    } else {
        run_adb(&["disconnect", trimmed]).await
    }
}

#[tauri::command]
pub(crate) async fn adb_list_packages(serial: String) -> Result<Vec<AdbPackageDto>, String> {
    let dev = serial.trim();
    if dev.is_empty() {
        return Err("no ADB device selected".into());
    }
    let enabled_out = run_adb(&["-s", dev, "shell", "pm", "list", "packages", "-e", "--user", "0"]).await?;
    let disabled_out = run_adb(&["-s", dev, "shell", "pm", "list", "packages", "-d", "--user", "0"]).await?;
    let all_out = run_adb(&["-s", dev, "shell", "pm", "list", "packages", "-u", "--user", "0"]).await?;

    let enabled = parse_package_list(&enabled_out);
    let disabled = parse_package_list(&disabled_out);
    let all = parse_package_list(&all_out);

    let mut result = Vec::with_capacity(all.len());
    for pkg in all {
        let state = if enabled.contains(&pkg) {
            "enabled"
        } else if disabled.contains(&pkg) {
            "disabled"
        } else {
            "uninstalled"
        };
        result.push(AdbPackageDto {
            package: pkg,
            state: state.to_owned(),
        });
    }
    Ok(result)
}

#[tauri::command]
pub(crate) async fn adb_package_action(
    serial: String,
    package: String,
    action: String,
) -> Result<String, String> {
    let dev = serial.trim();
    let pkg = package.trim();
    if dev.is_empty() {
        return Err("no ADB device selected".into());
    }
    if !is_valid_package(pkg) {
        return Err("invalid package name".into());
    }
    let args: Vec<&str> = match action.trim() {
        "uninstall" => vec!["-s", dev, "shell", "pm", "uninstall", "--user", "0", pkg],
        "disable" => vec!["-s", dev, "shell", "pm", "disable-user", "--user", "0", pkg],
        "enable" => vec!["-s", dev, "shell", "pm", "enable", pkg],
        "restore" => vec!["-s", dev, "shell", "cmd", "package", "install-existing", pkg],
        other => return Err(format!("unsupported ADB action: {other}")),
    };
    run_adb(&args).await
}

#[tauri::command]
pub(crate) async fn adb_device_control(
    action: String,
    peer_ip: Option<String>,
) -> Result<String, String> {
    let status = adb_status().await?;
    if !status.available {
        return Err("adb is not installed".into());
    }
    let serial = status
        .devices
        .iter()
        .find(|d| {
            d.state == "device"
                && peer_ip
                    .as_deref()
                    .is_some_and(|ip| !ip.is_empty() && d.serial.starts_with(ip))
        })
        .or_else(|| status.devices.iter().find(|d| d.state == "device"))
        .map(|d| d.serial.clone())
        .ok_or_else(|| "no ADB device connected; connect via Herramientas ADB first".to_string())?;

    match action.trim() {
        "vol_up" => run_adb(&["-s", &serial, "shell", "input", "keyevent", "24"]).await,
        "vol_down" => run_adb(&["-s", &serial, "shell", "input", "keyevent", "25"]).await,
        "vol_mute" => run_adb(&["-s", &serial, "shell", "input", "keyevent", "164"]).await,
        "ring" => {
            let _ = run_adb(&["-s", &serial, "shell", "input", "keyevent", "224"]).await;
            let _ = run_adb(&[
                "-s",
                &serial,
                "shell",
                "cmd",
                "notification",
                "post",
                "-t",
                "HyperClix",
                "hyperclix_find",
                "Buscando tu dispositivo",
            ])
            .await;
            run_adb(&[
                "-s",
                &serial,
                "shell",
                "am",
                "start",
                "-a",
                "android.settings.SOUND_SETTINGS",
            ])
            .await
        }
        other => Err(format!("unsupported device control action: {other}")),
    }
}
