# TROLL Control v0.1
Mobile-first PWA simulator/prototype for the DIY 36V GPS trolling motor.

Current: throttle, steering, forward/reverse state, Spot Lock toggle, Heading Hold, Cruise, emergency STOP, simulated telemetry, battery dashboard and installable PWA shell.

Hardware integration will remain separated from the UI. Planned path: Android/PWA -> ESP32 bridge -> Pixhawk/ArduPilot -> steering and propulsion controller. Bluetooth BMS telemetry will be added once the battery/BMS protocol is identified. Safety/failsafe authority remains onboard rather than relying on the phone.

### Map Go To (build 301)
Tap the simulated map to drop a destination pin, or tap a saved waypoint. Selection never starts a run. When the pin is in range and preflight is ready, the green Go To button starts the simulated run. The default and maximum radius are 1,320 ft (¼ mile); it can be reduced in Settings. The displayed range is straight-line distance. This prototype does not check the route for shoals, land, other boats, or obstacles and does not send commands to hardware.

### Straight map trolling (build 302)
Select a map pin and choose **Troll Here** for a straight fishing pass to the pin within the same Go To radius. Set a target from 0.5 to 3.0 mph (default 1.5 mph). It slows on approach and stops in neutral rather than starting Spot Lock. **Go To** still uses travel throttle and engages Spot Lock at arrival. All movement and speed are simulated.
