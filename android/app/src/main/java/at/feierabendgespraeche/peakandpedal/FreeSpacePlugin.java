package at.feierabendgespraeche.peakandpedal;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** How much room is left where the app keeps its maps. The web view itself only knows an upper limit. */
@CapacitorPlugin(name = "FreeSpace")
public class FreeSpacePlugin extends Plugin {

    @PluginMethod
    public void get(PluginCall call) {
        call.resolve(new JSObject().put("bytes", getContext().getFilesDir().getUsableSpace()));
    }
}
