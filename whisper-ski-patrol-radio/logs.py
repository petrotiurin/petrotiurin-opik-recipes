"""Two fictional ski-patrol radio logs. Each turn is (speaker, TTS voice, text)."""

RADIO_LOGS = [
    {
        "id": "saturday-morning",
        "title": "Saturday morning, Kestrel Ridge",
        "turns": [
            ("Patrol 4", "onyx", "Dispatch, Patrol 4. Skier down on Blue Heron, below the second chairlift tower. Adult male, conscious, possible broken lower leg."),
            ("Dispatch", "nova", "Patrol 4, Dispatch. Copy, skier down on Blue Heron. Sending the toboggan with Patrol 7. Is the injury serious?"),
            ("Patrol 4", "onyx", "Dispatch, Patrol 4. Moderate. He's stable, we are splinting the leg now. Request the snowmobile for the lower trail."),
            ("Dispatch", "nova", "Copy, snowmobile on its way, and I am alerting the clinic at the base lodge."),
            ("Patrol 9", "echo", "Dispatch, Patrol 9. Lift stop at the Summit Express top terminal. Child dangling from the chair, about six feet up, not hurt."),
            ("Dispatch", "nova", "Patrol 9, Dispatch. Minor, copy. Lift operations are slowing the chair. Do you need anything else?"),
            ("Patrol 9", "echo", "Negative, Dispatch. We have a rescue sling and will have the child down in two minutes."),
        ],
    },
    {
        "id": "sunday-afternoon",
        "title": "Sunday afternoon, Kestrel Ridge",
        "turns": [
            ("Patrol 2", "fable", "Dispatch, Patrol 2. Avalanche slide in the North Bowl gully, one skier buried to the chest, another missing."),
            ("Dispatch", "shimmer", "Patrol 2, Dispatch. Critical, copy. Dispatching Patrol 3 and Patrol 5, the avalanche dog team, and a helicopter. Clinic is on standby."),
            ("Patrol 2", "fable", "Dispatch, Patrol 2. We have dug the first skier out, breathing but cold. Searching for the second with beacons."),
            ("Dispatch", "shimmer", "Copy, Patrol 2. Helicopter is ten minutes out."),
            ("Patrol 6", "alloy", "Dispatch, Patrol 6. Snowboarder with a wrist injury at the terrain park, near the big jump. Conscious, walking, no urgency."),
            ("Dispatch", "shimmer", "Patrol 6, Dispatch. Minor, copy. Walk him to the first aid room, I'll send nobody else."),
        ],
    },
]
