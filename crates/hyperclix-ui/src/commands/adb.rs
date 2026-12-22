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

#[derive(Clone, Debug, Serialize)]
pub struct AdbDeviceSpecsDto {
    pub adb_connected: bool,
    pub serial: Option<String>,
    pub brand: Option<String>,
    pub model: Option<String>,
    pub processor: Option<String>,
    pub ram: Option<String>,
    pub storage: Option<String>,
    pub android_version: Option<String>,
    pub hyperos_version: Option<String>,
    pub rom_region: Option<String>,
    pub xiaomi_account: Option<String>,
    pub google_account: Option<String>,
    pub developer_mode: Option<bool>,
}

fn non_empty(s: &str) -> Option<String> {
    let t = s.trim();
    (!t.is_empty() && t != "unknown" && t != "null").then(|| t.to_owned())
}

fn detect_rom_region(incremental: &str) -> Option<String> {
    let upper = incremental.trim().to_ascii_uppercase();
    // Standard Xiaomi/HyperOS build code contains a 2-letter region before XM (e.g. XPMMIXM -> MI)
    let bytes = upper.as_bytes();
    if let Some(pos) = upper.find("XM")
        && pos >= 2
    {
        let code = std::str::from_utf8(&bytes[pos - 2..pos]).ok()?;
        let label = match code {
            "CN" => "China (CN)",
            "MI" => "Global (MI)",
            "EU" => "Europa / EEA (EU)",
            "IN" => "India (IN)",
            "RU" => "Rusia (RU)",
            "TW" => "Taiwán (TW)",
            "TR" => "Turquía (TR)",
            "ID" => "Indonesia (ID)",
            "JP" => "Japón (JP)",
            _ => return Some(format!("Otro ({code})")),
        };
        return Some(label.to_owned());
    }
    None
}

fn normalize_brand(raw_brand: &str, model: &str) -> String {
    let combined = format!("{raw_brand} {model}").to_ascii_uppercase();
    if combined.contains("POCO") {
        "POCO".to_owned()
    } else if combined.contains("REDMI") {
        "Redmi".to_owned()
    } else {
        "Xiaomi".to_owned()
    }
}

fn format_kb_to_gb(kb_str: &str) -> Option<String> {
    let kb: f64 = kb_str.trim().parse().ok()?;
    if kb <= 0.0 {
        return None;
    }
    let gb = kb / (1024.0 * 1024.0);
    Some(format!("{gb:.1} GB"))
}

fn extract_account_email(dumpsys: &str, account_type: &str) -> Option<String> {
    let needle = format!("type={account_type}");
    for line in dumpsys.lines() {
        if !line.contains(&needle) {
            continue;
        }
        if let Some(start) = line.find("name=") {
            let rest = &line[start + 5..];
            let email = rest.split([',', '}', ' ']).next().unwrap_or("").trim();
            if !email.is_empty() {
                return Some(email.to_owned());
            }
        }
    }
    None
}

#[tauri::command]
pub(crate) async fn adb_device_specs(
    peer_ip: Option<String>,
) -> Result<AdbDeviceSpecsDto, String> {
    let status = adb_status().await?;
    if !status.available {
        return Ok(AdbDeviceSpecsDto {
            adb_connected: false,
            serial: None,
            brand: None,
            model: None,
            processor: None,
            ram: None,
            storage: None,
            android_version: None,
            hyperos_version: None,
            rom_region: None,
            xiaomi_account: None,
            google_account: None,
            developer_mode: None,
        });
    }
    let Some(serial) = status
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
    else {
        return Ok(AdbDeviceSpecsDto {
            adb_connected: false,
            serial: None,
            brand: None,
            model: None,
            processor: None,
            ram: None,
            storage: None,
            android_version: None,
            hyperos_version: None,
            rom_region: None,
            xiaomi_account: None,
            google_account: None,
            developer_mode: None,
        });
    };

    let script = concat!(
        "echo BRAND=$(getprop ro.product.brand);",
        "echo MARKET=$(getprop ro.product.marketname);",
        "echo MODEL=$(getprop ro.product.model);",
        "echo SOC_MFG=$(getprop ro.soc.manufacturer);",
        "echo SOC=$(getprop ro.soc.model);",
        "echo HW=$(getprop ro.hardware);",
        "echo ANDROID=$(getprop ro.build.version.release);",
        "echo HYPEROS=$(getprop ro.mi.os.version.name);",
        "echo INCR=$(getprop ro.build.version.incremental);",
        "echo DEV=$(settings get global development_settings_enabled);",
        "echo MEM_KB=$(awk '/MemTotal/{print $2}' /proc/meminfo);",
        "echo STORAGE=$(df -h /data 2>/dev/null | awk 'NR==2{print $2\" (\"$4\" libre)\"}');",
        "echo '---ACCOUNTS---';",
        "dumpsys account 2>/dev/null | grep -E 'Account \\{name=' | head -n 40"
    );
    let out = run_adb(&["-s", &serial, "shell", script]).await?;

    let mut kv = std::collections::HashMap::<String, String>::new();
    let mut accounts_buf = String::new();
    let mut in_accounts = false;
    for line in out.lines() {
        if line.trim() == "---ACCOUNTS---" {
            in_accounts = true;
            continue;
        }
        if in_accounts {
            accounts_buf.push_str(line);
            accounts_buf.push('\n');
        } else if let Some((k, v)) = line.split_once('=') {
            kv.insert(k.trim().to_owned(), v.trim().to_owned());
        }
    }

    let raw_brand = kv.get("BRAND").map(String::as_str).unwrap_or_default();
    let market = kv.get("MARKET").and_then(|s| non_empty(s));
    let raw_model = kv.get("MODEL").and_then(|s| non_empty(s));
    let display_model = market.or(raw_model);
    let brand = normalize_brand(raw_brand, display_model.as_deref().unwrap_or_default());

    let soc_mfg = kv.get("SOC_MFG").and_then(|s| non_empty(s));
    let soc = kv
        .get("SOC")
        .and_then(|s| non_empty(s))
        .or_else(|| kv.get("HW").and_then(|s| non_empty(s)));
    let processor = match (soc_mfg, soc) {
        (Some(m), Some(s)) if !s.to_ascii_lowercase().contains(&m.to_ascii_lowercase()) => {
            Some(format!("{m} {s}"))
        }
        (_, Some(s)) => Some(s),
        (Some(m), None) => Some(m),
        _ => None,
    };

    let incr = kv.get("INCR").map(String::as_str).unwrap_or_default();
    let rom_region = detect_rom_region(incr);
    let hyperos_raw = kv.get("HYPEROS").and_then(|s| non_empty(s));
    let hyperos_version = match (hyperos_raw, non_empty(incr)) {
        (Some(h), Some(i)) => Some(format!("{h} ({i})")),
        (Some(h), None) => Some(h),
        (None, Some(i)) => Some(i),
        _ => None,
    };

    let ram = kv.get("MEM_KB").and_then(|s| format_kb_to_gb(s));
    let storage = kv.get("STORAGE").and_then(|s| non_empty(s));
    let android_version = kv.get("ANDROID").and_then(|s| non_empty(s));
    let dev_mode = kv.get("DEV").map(|v| v.trim() == "1");
    let xiaomi_account = extract_account_email(&accounts_buf, "com.xiaomi");
    let google_account = extract_account_email(&accounts_buf, "com.google");

    Ok(AdbDeviceSpecsDto {
        adb_connected: true,
        serial: Some(serial),
        brand: Some(brand),
        model: display_model,
        processor,
        ram,
        storage,
        android_version,
        hyperos_version,
        rom_region,
        xiaomi_account,
        google_account,
        developer_mode: dev_mode,
    })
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
