# TROLL Control v0.1
Mobile-first PWA simulator/prototype for the DIY 36V GPS trolling motor.

Current: throttle, steering, forward/reverse state, Spot Lock toggle, Heading Hold, Cruise, emergency STOP, simulated telemetry, battery dashboard and installable PWA shell.

Hardware integration will remain separated from the UI. Planned path: Android/PWA -> ESP32 bridge -> Pixhawk/ArduPilot -> steering and propulsion controller. Bluetooth BMS telemetry will be added once the battery/BMS protocol is identified. Safety/failsafe authority remains onboard rather than relying on the phone.

### Map Go To (build 303)
Tap the simulated map to drop a destination pin, or tap a saved waypoint. Selection never starts a run. When the pin is in range and preflight is ready, the green Go To button starts the simulated run. The default and maximum radius are 1,320 ft (¼ mile); it can be reduced in Settings. The displayed range is straight-line distance. This prototype does not check the route for shoals, land, other boats, or obstacles and does not send commands to hardware.

### Command Center weather
Weather uses device location only when the weather panel requests it. If location is unavailable, the optional Adel, GA preview is labeled separately. Approximate coordinates are sent directly to Open-Meteo for modeled conditions, the Iowa Environmental Mesonet for regional NEXRAD radar, and USGS for the base map. The app does not save the location. Radar and weather require internet access and are informational, not a navigation chart or marine warning system. The non-commercial prototype uses Open-Meteo's free API.

Drag the weather radar to browse, use **−** for a wider regional view, and use **⌖** on the map to recenter. The blue marker and the next three hourly rain chances stay tied to the original weather location while the map pans. Radar shows recent precipitation; the separate hourly outlook is the forecast.

### Prelaunch checks
The Command Center opens on a self-reported prelaunch checklist for recreational motorboats 16 to under 26 ft. Select Georgia, Florida, or both; USCG equipment checks are included. Skip does not create a record. Answer all checks to save, with issues and not-applicable answers kept distinct. From the helm, **Check Log** opens records saved in this browser. A saved record has a plain-text download for access without service. It is not an inspection certificate or substitute for legally required equipment and documents.

Track printed expiration or replacement dates from **Expiration reminders**. Dates are local to this browser; the app flags upcoming expiration two calendar months beforehand. Download and add a calendar event for an off-app notification. Replacing an item updates the tracker; calendar events previously imported are not automatically changed.

### Maintenance
Use **MAINT** for a customizable checklist of outboard and boat service items. Store the part number and enter the calendar and/or engine-hour intervals from the applicable manual. The tracker flags whichever limit comes first; engine hours are entered manually and are not derived from demo RPM. Logging service saves a dated history entry, including the part number in use, and advances the schedule. Calendar files are available for date-based reminders. Data is local to this browser.

### Install on Android
Open the [Command Center](https://shagy022.github.io/troll-control/command-center/) in Chrome (not the separate TROLL Control screen). Tap **Install app** on Prelaunch Check, or use Chrome’s **⋮ → Install and create shortcut → Install**. The home-screen icon opens the same hosted Command Center and uses the same Chrome-profile records; it does not enable offline operation, sync, or hardware control.

### Landscape tablet (build 305)
Both installed manifests permit any orientation. The boat helm fits a wide display with all main readouts, controls and lower cards; on landscape the trolling drawer opens beside the helm, resizes with its divider, and can expand to the whole tablet. The TROLL Control simulator uses a two-column helm/modes view and keeps STOP accessible. Map and weather use side-by-side layouts; long checklists and settings remain scrollable. Portrait support and stored data are unchanged. This is still a simulator with no onboard hardware connection.
