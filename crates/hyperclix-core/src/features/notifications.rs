//! Experimental listener probe for cross-device notification transfer (`NotificationTrans`).
//!
//! Opens the advertised `com.milink.service:NotificationTrans` channel and logs
//! incoming frames in hex and lossy UTF-8 so payload framing can be verified on real devices.

use crate::session::{ChannelEvent, Session, TRUST_PAIR};

const NOTIFICATION_SERVICE: &str = "com.milink.service:NotificationTrans";
const MAX_HEX_PREVIEW_BYTES: usize = 256;

fn preview_utf8(bytes: &[u8]) -> String {
    let slice = &bytes[..bytes.len().min(MAX_HEX_PREVIEW_BYTES)];
    slice
        .iter()
        .map(|&b| match b {
            0x20..=0x7e => b as char,
            b'\n' | b'\r' | b'\t' => ' ',
            _ => '.',
        })
        .collect()
}

impl Session {
    /// Start a background probe on `com.milink.service:NotificationTrans` when advertised.
    pub fn spawn_notification_probe(&self) {
        let Some(cap) = self.peer_service_data(NOTIFICATION_SERVICE) else {
            tracing::debug!(
                "[notif] session={} peer did not advertise {NOTIFICATION_SERVICE}",
                self.log_id()
            );
            return;
        };
        tracing::info!(
            "[notif] session={} peer advertised {NOTIFICATION_SERVICE} cap={}",
            self.log_id(),
            hex::encode(&cap)
        );
        let session = self.clone();
        tokio::spawn(async move {
            let channel = match session
                .open_channel(NOTIFICATION_SERVICE, TRUST_PAIR, session.sdk_platform())
                .await
            {
                Ok(ch) => ch,
                Err(err) => {
                    tracing::warn!(
                        "[notif] session={} open {NOTIFICATION_SERVICE} failed: {err:#}",
                        session.log_id()
                    );
                    return;
                }
            };
            tracing::info!(
                "[notif] session={} listening on {NOTIFICATION_SERVICE} channel={}",
                session.log_id(),
                channel.id()
            );
            let mut incoming = channel.subscribe();
            loop {
                match incoming.recv().await {
                    Ok(ChannelEvent::Data(bytes)) => {
                        let shown = &bytes[..bytes.len().min(MAX_HEX_PREVIEW_BYTES)];
                        tracing::info!(
                            "[notif] session={} recv len={} hex={} ascii=\"{}\"",
                            session.log_id(),
                            bytes.len(),
                            hex::encode(shown),
                            preview_utf8(&bytes)
                        );
                    }
                    Ok(ChannelEvent::Closed(reason)) => {
                        tracing::info!(
                            "[notif] session={} channel={} closed: {reason}",
                            session.log_id(),
                            channel.id()
                        );
                        break;
                    }
                    Err(err) => {
                        tracing::warn!(
                            "[notif] session={} channel={} recv error: {err}",
                            session.log_id(),
                            channel.id()
                        );
                        break;
                    }
                }
            }
        });
    }
}
