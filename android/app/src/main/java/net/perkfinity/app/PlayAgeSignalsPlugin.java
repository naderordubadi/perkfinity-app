package net.perkfinity.app;

import android.app.Activity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.agesignals.AgeSignalsAccessRequest;
import com.google.android.play.agesignals.AgeSignalsManager;
import com.google.android.play.agesignals.AgeSignalsManagerFactory;
import com.google.android.play.agesignals.AgeSignalsRequest;
import com.google.android.play.agesignals.ApplicableAgeFeaturesRequest;
import com.google.android.play.agesignals.model.AgeSignalsStatus;
import com.google.android.play.agesignals.model.ApplicableAgeFeature;
import java.util.Set;

@CapacitorPlugin(name = "AgeSignals")
public class PlayAgeSignalsPlugin extends Plugin {

    private static void resolveResult(
        PluginCall call,
        boolean supported,
        boolean required,
        boolean under13,
        boolean declined,
        boolean verificationRequired,
        Integer ageLower,
        Integer ageUpper
    ) {
        JSObject res = new JSObject();
        res.put("supported", supported);
        res.put("required", required);
        res.put("under13", under13);
        if (declined) res.put("declined", true);
        if (verificationRequired) res.put("verificationRequired", true);
        if (ageLower != null) res.put("ageLower", ageLower);
        if (ageUpper != null) res.put("ageUpper", ageUpper);
        call.resolve(res);
    }

    @PluginMethod
    public void checkAgeRange(PluginCall call) {
        try {
            if (getContext() == null || getActivity() == null) {
                resolveResult(call, false, false, false, false, false, null, null);
                return;
            }

            AgeSignalsManager manager = AgeSignalsManagerFactory.create(
                getContext().getApplicationContext()
            );

            // Step 1: Check whether mandatory age signal sharing applies in the user's region.
            manager
                .getApplicableAgeFeatures(ApplicableAgeFeaturesRequest.builder().build())
                .addOnSuccessListener(featuresResult -> {
                    Set<Integer> features = featuresResult != null ? featuresResult.features() : null;
                    if (features == null || !features.contains(ApplicableAgeFeature.MANDATORY_SHARING)) {
                        resolveResult(call, true, false, false, false, false, null, null);
                        return;
                    }

                    Activity currentActivity = getActivity();
                    if (currentActivity == null || currentActivity.isFinishing()) {
                        resolveResult(call, false, true, false, false, false, null, null);
                        return;
                    }

                    // Step 2: Request access to age signals via Google Play.
                    manager
                        .requestAgeSignalsAccess(
                            AgeSignalsAccessRequest.builder().setActivity(currentActivity).build()
                        )
                        .addOnSuccessListener(accessResult -> {
                            Integer status = accessResult != null ? accessResult.ageSignalsStatus() : null;
                            if (status != null && status == AgeSignalsStatus.SHARED) {
                                // Step 3: Read age bracket only after access status is SHARED.
                                manager
                                    .checkAgeSignals(AgeSignalsRequest.builder().build())
                                    .addOnSuccessListener(result -> {
                                        Integer ageLower = result != null ? result.ageLower() : null;
                                        Integer ageUpper = result != null ? result.ageUpper() : null;
                                        boolean under13 = (ageUpper != null && ageUpper < 13);
                                        resolveResult(call, true, true, under13, false, false, ageLower, ageUpper);
                                    })
                                    .addOnFailureListener(e ->
                                        resolveResult(call, false, true, false, false, false, null, null)
                                    );
                            } else if (status != null && status == AgeSignalsStatus.NOT_SHARED) {
                                resolveResult(call, true, true, false, true, false, null, null);
                            } else if (status != null && status == AgeSignalsStatus.VERIFICATION_REQUIRED) {
                                resolveResult(call, true, true, false, false, true, null, null);
                            } else {
                                resolveResult(call, false, true, false, false, false, null, null);
                            }
                        })
                        .addOnFailureListener(e ->
                            resolveResult(call, false, true, false, false, false, null, null)
                        );
                })
                .addOnFailureListener(e ->
                    resolveResult(call, false, false, false, false, false, null, null)
                );
        } catch (Throwable t) {
            resolveResult(call, false, false, false, false, false, null, null);
        }
    }
}
