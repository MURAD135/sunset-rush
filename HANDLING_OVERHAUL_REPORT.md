# GT / Golden Coast — Handling study

Baseline 5cb468c, Simcade, stock GT (1,460 kg, 420 Nm, 2.70 m wheelbase). The prior stable build and its normal save remain available. The original local JSON files are write-once outputs of scripts/handling-bench.mjs and tests/handling-track.mjs with the legacy argument.

## Baseline diagnosis

Browser key events for gas and steering reached the first 60 Hz physics tick. A 10/s exponential rack filter took 233 ms to deliver 90% of a step. Contact relaxation at static load was 0.44 m and yaw damping applied even in clean turns. The 9/s chase filter independently took 267 ms to track 90% of a heading step at 60 Hz. Pose interpolation displays the previous and current simulation samples, adding up to one simulation interval. These measurements exclude hardware input and display scanout.

The GT launched from an idle-limited torque curve. Shifts cut torque for 170 ms and the old traction control responded to the last wheel slip even on initial takeoff. The brake distribution and the lateral-first friction budget could starve longitudinal force. The old edge collision retained 60% of speed irrespective of incidence angle. Rolling resistance (0.014) and aerodynamic drag grow naturally with speed. There was no measured reason to reduce mass or move the simulation into a worker.

The level test strip isolates acceleration and braking from slope, rivals and track limits. The camera test turns the target by 0.2 rad. The drift test releases steering and handbrake at 0.5 s and times the first 12 consecutive samples below 2 degrees slip and 0.08 rad/s yaw. Fixed-clock cadence tests replay identical controls at simulated display rates. Real frame timing and keyboard observations use the browser on Golden Coast.
