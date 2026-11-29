import { featureFlags } from 'react-native-screens';

// A screen or its header that tells the shadow tree its size at once commits the tree on the main thread, in the
// middle of a window's resize; if the JavaScript thread is measuring text right then, each waits on the other
// until iOS ends the app. Sent through the queue instead, the size lands a frame later.
featureFlags.experiment.synchronousScreenUpdatesEnabled = false;
featureFlags.experiment.synchronousHeaderConfigUpdatesEnabled = false;
featureFlags.experiment.synchronousHeaderSubviewUpdatesEnabled = false;
