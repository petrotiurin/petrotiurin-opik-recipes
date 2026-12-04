"""Generate the fictional Alder Ridge National Park trail-guide PDFs with reportlab."""

import pathlib

from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

from . import PDF_DIR

# filename -> (title, [(section heading, [paragraphs])]). Each fact lives in exactly one section.
GUIDES: dict[str, tuple[str, list[tuple[str, list[str]]]]] = {
    "trail-difficulty.pdf": ("Alder Ridge NP: Trail Difficulty Guide", [
        ("1. Heron Falls Loop", [
            "Easy. 3.2 km loop with 80 m of climbing, about 1 hour 15 minutes. Wide gravel path, "
            "suitable for strollers. Dogs on leash are allowed.",
        ]),
        ("2. Larkspur Ridge Trail", [
            "Moderate. 11 km out-and-back with 640 m of climbing, about 5 hours. Rocky switchbacks "
            "above the 1,900 m treeline. Trekking poles recommended.",
        ]),
        ("3. Cinder Notch Scramble", [
            "Strenuous. 14.5 km round trip with 1,320 m of climbing, 8 to 9 hours. Includes a "
            "Class 3 scramble on the final 400 m to the summit. Helmets are recommended. "
            "Dogs are not allowed.",
        ]),
    ]),
    "permits-and-fees.pdf": ("Alder Ridge NP: Permits and Fees", [
        ("1. Day Hiking", [
            "Day hikes need no permit. The park entrance fee is $20 per vehicle, valid for 3 days.",
        ]),
        ("2. Overnight Camping", [
            "Backcountry camping requires a permit costing $12 per person per night. Permits are "
            "released on the 1st of each month for the following month's dates at 8:00 a.m. "
            "Mountain Time through the park reservation site. Groups are limited to 8 people.",
        ]),
        ("3. Cinder Notch Summit Permit", [
            "Hikers attempting Cinder Notch Scramble need a free summit permit, limited to 40 "
            "per day, issued at the Visitor Center from 6:00 a.m. on the day of the hike.",
        ]),
    ]),
    "water-and-safety.pdf": ("Alder Ridge NP: Water Sources and Safety", [
        ("1. Water Sources", [
            "Potable tap water is available only at the Visitor Center and Heron Falls trailhead. "
            "The Larkspur Ridge Trail has one reliable stream, Tamarack Creek, at km 4.5; it must "
            "be filtered or treated. There is no water on Cinder Notch Scramble: carry at least "
            "3 liters per person.",
        ]),
        ("2. Wildlife", [
            "Black bears are active from May to October. Store food in the bear lockers provided "
            "at the Larkspur and Tamarack campsites. Carry bear spray on all trails above 1,500 m.",
        ]),
    ]),
    "closures-and-seasons.pdf": ("Alder Ridge NP: Closures and Seasons", [
        ("1. Seasonal Closures", [
            "Larkspur Ridge Trail is closed from November 1 to May 31 because of avalanche risk. "
            "Cinder Notch Scramble opens July 1 and closes September 30, weather permitting. "
            "Heron Falls Loop is open year-round.",
        ]),
        ("2. Current Closures", [
            "The Tamarack Creek footbridge on Larkspur Ridge Trail is closed for repair through "
            "August 15. Hikers must ford the creek, which can be knee-deep in early summer.",
        ]),
    ]),
}


def generate_pdfs(out_dir: pathlib.Path = PDF_DIR) -> list[pathlib.Path]:
    """Write every guide PDF into out_dir and return the paths."""
    out_dir.mkdir(parents=True, exist_ok=True)
    styles = getSampleStyleSheet()
    paths = []
    for filename, (title, sections) in GUIDES.items():
        path = out_dir / filename
        story = [Paragraph(title, styles["Title"]), Spacer(1, 12)]
        for heading, paragraphs in sections:
            story.append(Paragraph(heading, styles["Heading2"]))
            story += [Paragraph(text, styles["BodyText"]) for text in paragraphs]
        SimpleDocTemplate(str(path), pagesize=LETTER, title=title, author="Alder Ridge NP",
                          leftMargin=inch, rightMargin=inch).build(story)
        paths.append(path)
    return paths
