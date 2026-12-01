package com.weblytic360.nivo;

import android.Manifest;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.Settings;
import android.provider.Telephony;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.Locale;

/**
 * Reads credit card bill SMS from the phone's inbox so Nivo can fill in bill amounts and due dates.
 * Only messages that look like a card bill (they mention a card and a due amount or a statement) leave
 * this class, and they only go to the app's own JavaScript. Nothing is uploaded anywhere.
 */
@CapacitorPlugin(name = "SmsInbox", permissions = { @Permission(strings = { Manifest.permission.READ_SMS }, alias = "sms") })
public class SmsInboxPlugin extends Plugin {

    private static final int MAX_MESSAGES = 300;
    private static final long DAY_MS = 24L * 60L * 60L * 1000L;

    @PluginMethod
    public void read(PluginCall call) {
        if (getPermissionState("sms") != PermissionState.GRANTED) {
            requestPermissionForAlias("sms", call, "afterPermission");
            return;
        }
        readInbox(call);
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (getPermissionState("sms") == PermissionState.GRANTED) {
            readInbox(call);
        } else {
            call.reject("SMS permission was not given", "DENIED");
        }
    }

    // Opens this app's page in Android settings, for when SMS access was turned off with "Don't allow".
    @PluginMethod
    public void openSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open settings", e);
        }
    }

    private void readInbox(PluginCall call) {
        final int days = Math.max(1, Math.min(call.getInt("days", 45), 120));
        getBridge().execute(() -> {
            long since = System.currentTimeMillis() - days * DAY_MS;
            JSArray out = new JSArray();
            String[] projection = { Telephony.Sms._ID, Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE };
            try (
                Cursor c = getContext()
                    .getContentResolver()
                    .query(Telephony.Sms.Inbox.CONTENT_URI, projection, Telephony.Sms.DATE + " >= ?", new String[] { String.valueOf(since) }, Telephony.Sms.DATE + " DESC")
            ) {
                while (c != null && c.moveToNext() && out.length() < MAX_MESSAGES) {
                    String body = c.getString(2);
                    if (body == null || !looksLikeCardBill(body)) continue;
                    JSObject m = new JSObject();
                    m.put("id", c.getString(0));
                    m.put("from", c.getString(1) == null ? "" : c.getString(1));
                    m.put("body", body);
                    m.put("date", c.getLong(3));
                    out.put(m);
                }
            } catch (Exception e) {
                call.reject("Could not read SMS", e);
                return;
            }
            JSObject res = new JSObject();
            res.put("messages", out);
            call.resolve(res);
        });
    }

    private static boolean looksLikeCardBill(String body) {
        String s = body.toLowerCase(Locale.ROOT);
        return s.contains("card") && (s.contains("due") || s.contains("statement") || s.contains("payable"));
    }
}
