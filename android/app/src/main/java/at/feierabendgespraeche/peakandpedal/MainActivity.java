package at.feierabendgespraeche.peakandpedal;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.content.IntentCompat;
import com.getcapacitor.BridgeActivity;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        setIntent(shareToView(getIntent()));
        registerPlugin(FreeSpacePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(shareToView(intent));
    }

    /** "Share" and "Open with" take the same way into the app from here on. */
    static Intent shareToView(Intent in) {
        if (in == null || !Intent.ACTION_SEND.equals(in.getAction())) return in;
        Uri file = IntentCompat.getParcelableExtra(in, Intent.EXTRA_STREAM, Uri.class);
        if (file == null) {
            String text = in.getStringExtra(Intent.EXTRA_TEXT);
            Matcher link = Pattern.compile("https?://\\S+").matcher(text == null ? "" : text);
            if (!link.find()) return in;
            file = Uri.parse("peakandpedal://localhost/import").buildUpon().appendQueryParameter("url", link.group()).build();
        } else if (!"content".equals(file.getScheme())) {
            return in; // never read private files on behalf of another app
        }
        Intent out = new Intent(in);
        out.setAction(Intent.ACTION_VIEW);
        out.setData(file);
        out.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        return out;
    }
}
