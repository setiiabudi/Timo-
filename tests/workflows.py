from datetime import date, datetime, timedelta
import json
from pathlib import Path
import re
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:5173"
OUT = Path(r"C:\Users\User\AppData\Local\Temp\opencode")
OUT.mkdir(parents=True, exist_ok=True)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" and "503 (Service Unavailable)" not in message.text and "502 (Bad Gateway)" not in message.text else None)

    def inspect_layout(name):
        page.screenshot(path=str(OUT / f"timo-{name}-desktop.png"), full_page=True)
        for label, width, height in [("tablet", 1024, 900), ("tablet-small", 768, 1024), ("mobile", 390, 844), ("mobile-small", 360, 780)]:
            responsive_context = browser.new_context(viewport={"width": width, "height": height}, reduced_motion="reduce")
            saved_data = page.evaluate("localStorage.getItem('timo-data-v1')")
            if saved_data:
                responsive_context.add_init_script(f"localStorage.setItem('timo-data-v1', {json.dumps(saved_data)})")
            responsive_page = responsive_context.new_page()
            route = page.evaluate("window.location.hash || '#home'")
            responsive_page.goto(f"{BASE}{route}", wait_until="networkidle")
            overflow = responsive_page.evaluate("""() => ({
                viewport: [window.innerWidth, document.documentElement.clientWidth],
                width: document.documentElement.scrollWidth,
                hero: (() => { const art = document.querySelector('.welcome-art'); if (!art) return null; const image = art.querySelector('img'); return { display: getComputedStyle(art).display, art: art.getBoundingClientRect().toJSON(), image: image.getBoundingClientRect().toJSON(), bubble: getComputedStyle(art.querySelector('.mascot-bubble')).display } })(),
                offenders: [...document.querySelectorAll('body *:not(.skip-link)')].filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1).slice(0, 8).map((el) => `${el.tagName}.${String(el.className).slice(0, 45)}:${Math.round(el.getBoundingClientRect().left)}-${Math.round(el.getBoundingClientRect().right)}`),
            })""")
            assert overflow["width"] == width, f"{name} {label} viewport={overflow['viewport']} width={overflow['width']} offenders={overflow['offenders']}"
            if name == "dashboard" and label == "tablet":
                assert overflow["hero"]["display"] != "none" and overflow["hero"]["image"]["right"] <= width, overflow["hero"]
            if name == "dashboard" and label == "mobile":
                assert overflow["hero"]["display"] == "none", overflow["hero"]
            if label == "mobile":
                responsive_page.screenshot(path=str(OUT / f"timo-{name}-mobile.png"), full_page=True)
            elif name.startswith("learning") and label in ("tablet", "tablet-small"):
                responsive_page.screenshot(path=str(OUT / f"timo-{name}-{label}.png"), full_page=True)
            responsive_context.close()

    def select_calendar_date(value):
        calendar_date = date.fromisoformat(value)
        target_month = calendar_date.strftime("%B %Y")
        for _ in range(24):
            current_month = page.locator(".calendar-month-card .month-grid-heading h2").inner_text()
            if current_month == target_month:
                break
            current_date = datetime.strptime(current_month, "%B %Y")
            target_date = datetime.strptime(target_month, "%B %Y")
            direction = "Next" if target_date > current_date else "Previous"
            page.locator(f".calendar-month-card .month-controls button[aria-label='{direction} month']").click()
        label = f"{calendar_date.strftime('%A, %B')} {calendar_date.day}"
        page.locator(".calendar-month-card .calendar-day").evaluate_all("""(elements, label) => {
            const day = elements.find((element) => element.getAttribute('aria-label').startsWith(label));
            if (!day) throw new Error(`Calendar day not found: ${label}`);
            if (day.getAttribute('aria-pressed') !== 'true') day.click();
        }""", label)

    page.goto(BASE, wait_until="networkidle")
    assert page.get_by_role("heading", level=1).is_visible()
    local_time = page.evaluate("""() => {
        const now = new Date(); const hour = now.getHours();
        const greeting = hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 18 ? 'Good afternoon' : 'Good evening';
        return { greeting, date: now.toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric' }) };
    }""")
    assert page.get_by_role("heading", level=1).inner_text().startswith(local_time["greeting"])
    assert page.locator(".welcome-date").inner_text() == local_time["date"]
    root_layout = page.evaluate("""() => {
        const rect = (selector) => { const box = document.querySelector(selector).getBoundingClientRect(); return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height }; };
        return { viewport: { width: innerWidth, height: innerHeight }, htmlWidth: document.documentElement.scrollWidth, bodyMargin: getComputedStyle(document.body).margin, root: rect('#root'), shell: rect('.app-frame'), sidebar: rect('.sidebar'), workspace: rect('.workspace') };
    }""")
    assert root_layout["bodyMargin"] == "0px", root_layout
    assert root_layout["htmlWidth"] == root_layout["viewport"]["width"], root_layout
    assert root_layout["shell"]["left"] == 0 and root_layout["shell"]["top"] == 0 and root_layout["shell"]["width"] == root_layout["viewport"]["width"], root_layout
    assert root_layout["sidebar"]["left"] == 0 and root_layout["sidebar"]["top"] == 0 and root_layout["sidebar"]["bottom"] == root_layout["viewport"]["height"], root_layout
    assert root_layout["workspace"]["left"] == root_layout["sidebar"]["width"] and root_layout["workspace"]["right"] == root_layout["viewport"]["width"], root_layout
    assert page.get_by_text("No activities yet").is_visible()
    initial_data = page.evaluate("JSON.parse(localStorage.getItem('timo-data-v1'))")
    assert not initial_data["tasks"] and not initial_data["events"] and not initial_data["topics"] and not initial_data["roadmap"] and not initial_data["expenses"] and not initial_data["dailySummaries"]
    assert initial_data["learningGoal"] is None and not initial_data["learningPath"] and not initial_data["learningMaterials"] and not initial_data["practiceAttempts"] and not initial_data["learningActivity"] and not initial_data["learningChat"]
    assert initial_data["settings"]["displayName"] == ""
    assert page.get_by_text("Budi").count() == 0
    assert page.get_by_text("Make Timo yours").count() == 0
    assert page.get_by_text("No activities yet").is_visible()
    assert page.get_by_role("button", name="Add Activity").is_visible()
    assert page.get_by_role("button", name="View full schedule").is_visible()
    assert page.get_by_role("button", name="Start Learning").is_visible()
    assert page.locator(".learning-progress-card progress").count() == 0
    assert page.locator(".insight-bulb").bounding_box()["width"] <= 46
    assert page.locator(".insight-bulb svg").is_visible()
    assert page.request.get(f"{BASE}/api/health").status == 200
    page.add_script_tag(path=r"C:\Timo\node_modules\axe-core\axe.min.js")

    def audit_accessibility(name, target=page):
        if target.evaluate("typeof axe === 'undefined'"):
            target.add_script_tag(path=r"C:\Timo\node_modules\axe-core\axe.min.js")
        violations = target.evaluate("""async () => (await axe.run()).violations.map((item) => ({
            id: item.id,
            impact: item.impact,
            nodes: item.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })),
        }))""")
        assert not violations, f"{name} accessibility violations: {violations}"

    audit_accessibility("dashboard")
    inspect_layout("dashboard")
    assert page.get_by_text("Start your learning journey").is_visible()
    assert page.get_by_role("button", name="Start Learning").is_visible()
    assert page.locator(".learning-progress-card progress").count() == 0
    hero_geometry = page.evaluate("""() => {
        const text = document.querySelector('.welcome-copy').getBoundingClientRect();
        const robot = document.querySelector('.welcome-art img');
        const image = robot.getBoundingClientRect();
        const bubble = document.querySelector('.mascot-bubble').getBoundingClientRect();
        const art = document.querySelector('.welcome-art').getBoundingClientRect();
        return { fit:getComputedStyle(robot).objectFit, natural:[robot.naturalWidth,robot.naturalHeight], aspect:image.width/image.height, artWidth:art.width, textRight:text.right, imageLeft:image.left, imageRight:image.right, bubbleLeft:bubble.left, bubbleRight:bubble.right };
    }""")
    assert hero_geometry["fit"] == "contain" and hero_geometry["natural"] == [318, 180]
    assert abs(hero_geometry["aspect"] - 318 / 180) < .01 and hero_geometry["artWidth"] >= 500, hero_geometry
    assert hero_geometry["textRight"] < hero_geometry["imageLeft"], hero_geometry
    assert hero_geometry["textRight"] < hero_geometry["bubbleLeft"], hero_geometry
    assert hero_geometry["bubbleRight"] <= page.locator(".welcome-row").bounding_box()["x"] + page.locator(".welcome-row").bounding_box()["width"], hero_geometry

    mobile_context = browser.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    mobile_page = mobile_context.new_page()
    mobile_page.goto(BASE, wait_until="networkidle")
    mobile_page.add_script_tag(path=r"C:\Timo\node_modules\axe-core\axe.min.js")
    mobile_page.get_by_role("button", name="Tasks", exact=True).click()
    mobile_page.get_by_role("heading", name="My Tasks", level=1).wait_for()
    mobile_page.get_by_role("button", name="Add task").click()
    audit_accessibility("mobile task form", mobile_page)
    assert mobile_page.evaluate("document.documentElement.scrollWidth === document.documentElement.clientWidth")
    mobile_page.screenshot(path=str(OUT / "timo-add-task-dialog-mobile.png"), full_page=True)
    mobile_page.keyboard.press("Escape")
    mobile_page.get_by_role("button", name="Calendar", exact=True).click()
    mobile_page.get_by_role("heading", name="Calendar", exact=True, level=1).wait_for()
    mobile_page.get_by_role("button", name="Add schedule").first.click()
    mobile_page.get_by_role("button", name="Import file").click()
    next_monday = date.today() + timedelta(days=(7 - date.today().weekday()) % 7)
    following_monday = next_monday + timedelta(days=7)
    mobile_page.route("**/api/schedule/extract", lambda route: route.fulfill(status=200, json={"classes": [{
        "title": "Intro to Design", "dayOfWeek": "Monday", "startTime": "13:00", "endTime": "14:30", "location": "Room A12", "confidence": 0.93, "dates": [next_monday.isoformat(), following_monday.isoformat()],
    }]}))
    mobile_page.locator(".schedule-upload-area input[type=file]").set_input_files({
        "name": "class-schedule.png", "mimeType": "image/png",
        "buffer": __import__("base64").b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/sWQAAAAASUVORK5CYII="),
    })
    mobile_page.get_by_text("Review extracted classes", exact=True).wait_for()
    audit_accessibility("mobile schedule review", mobile_page)
    assert mobile_page.evaluate("document.documentElement.scrollWidth === document.documentElement.clientWidth")
    mobile_page.screenshot(path=str(OUT / "timo-schedule-extraction-review-mobile.png"), full_page=True)
    mobile_context.close()

    page.get_by_role("button", name="Tasks").first.click()
    page.get_by_role("heading", name="My Tasks", level=1).wait_for()
    audit_accessibility("tasks")
    inspect_layout("tasks")
    assert [re.sub(r"\s+", " ", button.inner_text()).strip() for button in page.locator(".task-filters .filter-button").all()] == ["All Tasks 0", "Pending 0", "Completed 0"]
    assert page.get_by_role("button", name="In Progress", exact=True).count() == 0
    page.get_by_role("button", name="Add task").click()
    audit_accessibility("task form")
    page.screenshot(path=str(OUT / "timo-add-task-dialog.png"), full_page=True)
    assert page.locator("input[type=file]").count() == 0
    page.get_by_label(re.compile("Task name")).fill("Workflow persistence task")
    page.get_by_label(re.compile("Subject / course")).fill("Browser testing")
    page.get_by_label(re.compile("Deadline date")).fill((date.today() + timedelta(days=2)).isoformat())
    page.get_by_label(re.compile("Deadline time")).fill("17:00")
    page.get_by_role("button", name="Add task", exact=True).last.click()
    assert page.get_by_role("heading", name="Workflow persistence task").is_visible()
    page.keyboard.press("Escape")
    assert page.get_by_role("heading", name="Task details").count() == 0
    page.locator(".task-card-open").filter(has_text="Workflow persistence task").click()
    page.get_by_role("button", name="Edit task").click()
    page.get_by_label(re.compile("Task name")).fill("Edited workflow task")
    page.get_by_role("button", name="Save changes").click()
    assert page.get_by_role("heading", name="Edited workflow task").is_visible()
    page.keyboard.press("Escape")
    assert page.get_by_role("heading", name="Task details").count() == 0
    page.get_by_role("checkbox", name="Complete Edited workflow task").check()
    page.get_by_role("button", name=re.compile("^Completed")).click()
    assert page.get_by_text("Edited workflow task").is_visible()
    page.reload(wait_until="networkidle")
    assert page.get_by_text("Edited workflow task").is_visible()
    page.get_by_role("button", name=re.compile("Edited workflow task")).click()
    page.get_by_role("button", name="Delete").click()
    page.get_by_role("button", name="Delete task").click()
    assert page.get_by_text("Edited workflow task").count() == 0
    page.get_by_role("button", name="All Tasks").click()
    page.get_by_role("button", name="Add task").click()
    page.get_by_label(re.compile("Task name")).fill("Overdue workflow task")
    page.get_by_label(re.compile("Deadline date")).fill((date.today() - timedelta(days=1)).isoformat())
    page.get_by_label(re.compile("Deadline time")).fill("09:00")
    page.get_by_role("button", name="Add task", exact=True).last.click()
    page.keyboard.press("Escape")
    page.get_by_role("checkbox", name="Complete Overdue workflow task").check()
    assert page.get_by_text(re.compile(r"Completed \d+ (?:minutes?|hours?|days?) late")).is_visible()

    page.get_by_role("button", name="Calendar").first.click()
    page.get_by_role("heading", name="Calendar", level=1).wait_for()
    audit_accessibility("calendar")
    inspect_layout("calendar")
    assert page.get_by_text("Your schedule is empty").is_visible()
    local_dates = page.evaluate("""() => {
        const key = (date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
        const now = new Date();
        const past = new Date(now.getFullYear(), now.getMonth(), 0);
        const future = new Date(now.getFullYear(), now.getMonth()+1, 8);
        return { today:key(now), past:key(past), future:key(future) };
    }""")
    dot = lambda date_key: page.locator(f'.calendar-day[data-date="{date_key}"] .activity-dot')
    completed_task_date = page.evaluate("""() => JSON.parse(localStorage.getItem('timo-data-v1')).tasks.find((task) => task.title === 'Overdue workflow task').deadline.slice(0,10)""")
    assert dot(completed_task_date).count() == 0
    assert dot(local_dates["past"]).count() == 0
    assert dot(local_dates["today"]).count() == 0
    assert dot(local_dates["future"]).count() == 0

    def add_calendar_activity(title, date_key):
        page.get_by_role("button", name="Add schedule").first.click()
        page.get_by_label(re.compile("Title")).fill(title)
        page.get_by_label("Date").fill(date_key)
        page.get_by_role("button", name="Add event").click()

    add_calendar_activity("Today dot workflow", local_dates["today"])
    today_dot = dot(local_dates["today"])
    assert today_dot.count() == 1
    assert "activity-dot-blue" in today_dot.get_attribute("class")
    assert today_dot.evaluate("element => getComputedStyle(element).backgroundColor") == "rgb(59, 130, 246)"
    page.reload(wait_until="networkidle")
    assert dot(local_dates["today"]).count() == 1
    page.get_by_role("button", name=re.compile("Today dot workflow")).click()
    page.get_by_role("button", name="Edit schedule").click()
    page.get_by_label("Date").fill(local_dates["past"])
    page.get_by_role("button", name="Save changes").click()
    assert dot(local_dates["today"]).count() == 0
    select_calendar_date(local_dates["past"])
    past_dot = dot(local_dates["past"])
    assert past_dot.count() == 1
    assert "activity-dot-past" in past_dot.get_attribute("class")
    assert past_dot.evaluate("element => getComputedStyle(element).backgroundColor") == "rgb(123, 132, 146)"
    page.reload(wait_until="networkidle")
    select_calendar_date(local_dates["past"])
    assert dot(local_dates["past"]).evaluate("element => getComputedStyle(element).backgroundColor") == "rgb(123, 132, 146)"
    page.get_by_role("button", name=re.compile("Today dot workflow")).click()
    page.get_by_role("button", name="Edit schedule").click()
    page.get_by_label("Date").fill(local_dates["future"])
    page.get_by_role("button", name="Save changes").click()
    assert dot(local_dates["past"]).count() == 0
    select_calendar_date(local_dates["future"])
    future_dot = dot(local_dates["future"])
    assert future_dot.count() == 1
    assert "activity-dot-blue" in future_dot.get_attribute("class")
    assert future_dot.evaluate("element => getComputedStyle(element).backgroundColor") == "rgb(59, 130, 246)"
    page.reload(wait_until="networkidle")
    select_calendar_date(local_dates["future"])
    assert dot(local_dates["future"]).count() == 1
    page.get_by_role("button", name=re.compile("Today dot workflow")).click()
    page.get_by_role("button", name="Delete").click()
    page.get_by_role("button", name="Delete event").click()
    assert dot(local_dates["future"]).count() == 0
    select_calendar_date(local_dates["today"])
    page.get_by_role("button", name="Add schedule").first.click()
    page.get_by_role("button", name="Import file").click()
    page.route("**/api/schedule/extract", lambda route: route.fulfill(status=503, json={"error": "Schedule reading requires GEMINI_API_KEY; you can still add classes manually."}))
    page.locator(".schedule-upload-area input[type=file]").set_input_files({
        "name": "class-schedule.png", "mimeType": "image/png",
        "buffer": __import__("base64").b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/sWQAAAAASUVORK5CYII="),
    })
    unavailable_notice = page.get_by_role("alert").filter(has_text="GEMINI_API_KEY")
    unavailable_notice.wait_for()
    assert unavailable_notice.is_visible()
    assert page.locator(".extracted-class-list").count() == 0
    page.locator(".planner-dialog").get_by_role("button", name="Cancel").click()
    assert page.get_by_role("heading", name="Add new schedule").is_visible()
    page.keyboard.press("Escape")
    page.evaluate("""(day) => {
        const data = JSON.parse(localStorage.getItem('timo-data-v1'));
        data.events.push({ id: 'old-import-0', seriesId: 'old-import', seriesInstance: true, recurring: 'weekly',
            title: 'Old imported class', date: day, startTime: '08:00', endTime: '09:00',
            type: 'Class', description: 'Imported class schedule', reminder: '' });
        localStorage.setItem('timo-data-v1', JSON.stringify(data));
    }""", next_monday.isoformat())
    page.reload(wait_until="networkidle")
    page.unroute("**/api/schedule/extract")
    page.route("**/api/schedule/extract", lambda route: route.fulfill(status=200, json={"classes": [{
        "title": "Intro to Design", "dayOfWeek": "Monday", "startTime": "13:00", "endTime": "14:30", "location": "Room A12", "confidence": 0.93, "dates": [next_monday.isoformat(), following_monday.isoformat()],
    }]}))
    page.get_by_role("button", name="Add schedule").first.click()
    page.get_by_role("button", name="Import file").click()
    page.locator(".schedule-upload-area input[type=file]").set_input_files({
        "name": "class-schedule.png", "mimeType": "image/png",
        "buffer": __import__("base64").b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/sWQAAAAASUVORK5CYII="),
    })
    review_heading = page.get_by_text("Review extracted classes", exact=True)
    review_heading.wait_for()
    assert review_heading.is_visible()
    audit_accessibility("schedule extraction review")
    page.screenshot(path=str(OUT / "timo-schedule-extraction-review.png"), full_page=True)
    assert page.get_by_label("Course name").input_value() == "Intro to Design"
    assert page.evaluate("JSON.parse(localStorage.getItem('timo-data-v1')).events.filter((item) => item.title === 'Intro to Design').length") == 0
    page.get_by_label("Replace 1 older imported weekly sessions with these dated sessions").check()
    page.get_by_role("button", name="Replace old imports and add 2 dated class sessions to calendar").click()
    page.keyboard.press("Escape")
    imported_count = page.evaluate("""() => JSON.parse(localStorage.getItem('timo-data-v1')).events.filter((item) => item.title === 'Intro to Design').length""")
    assert imported_count == 2
    assert page.evaluate("""() => JSON.parse(localStorage.getItem('timo-data-v1')).events.every((item) => item.id !== 'old-import-0')""")
    imported_class_date = page.evaluate("""() => JSON.parse(localStorage.getItem('timo-data-v1')).events.find((item) => item.title === 'Intro to Design').date""")
    select_calendar_date(imported_class_date)
    page.get_by_role("button", name=re.compile("Intro to Design")).click()
    page.get_by_role("button", name="Delete").click()
    page.get_by_role("button", name="Delete event").click()
    select_calendar_date(following_monday.isoformat())
    page.get_by_role("button", name=re.compile("Intro to Design")).click()
    page.get_by_role("button", name="Delete").click()
    page.get_by_role("button", name="Delete event").click()
    assert page.evaluate("JSON.parse(localStorage.getItem('timo-data-v1')).events.every((item) => item.title !== 'Intro to Design')")
    page.unroute("**/api/schedule/extract")
    page.get_by_role("button", name="Add schedule").first.click()
    audit_accessibility("event form")
    page.get_by_label(re.compile("Title")).fill("Workflow calendar event")
    page.get_by_role("button", name="Add event").click()
    assert page.get_by_text("Workflow calendar event").is_visible()
    page.get_by_role("button", name=re.compile("Workflow calendar event")).click()
    page.get_by_role("button", name="Edit schedule").click()
    page.get_by_label(re.compile("Title")).fill("Edited workflow event")
    page.get_by_role("button", name="Save changes").click()
    assert page.get_by_text("Edited workflow event").is_visible()
    page.get_by_role("button", name=re.compile("Edited workflow event")).click()
    page.get_by_role("button", name="Delete").click()
    page.get_by_role("button", name="Delete event").click()
    assert page.get_by_text("Edited workflow event").count() == 0
    page.get_by_role("button", name="Add schedule").first.click()
    page.get_by_role("radio", name="Class").check()
    page.get_by_label(re.compile("Title")).fill("Workflow weekly class")
    page.get_by_label("Repeat weekly").check()
    page.get_by_role("button", name="Add event").click()
    series_count = page.evaluate("""() => JSON.parse(localStorage.getItem('timo-data-v1')).events.filter((item) => item.title === 'Workflow weekly class').length""")
    assert series_count == 12
    class_date = page.evaluate("""() => JSON.parse(localStorage.getItem('timo-data-v1')).events.find((item) => item.title === 'Workflow weekly class').date""")
    select_calendar_date(class_date)
    page.get_by_role("button", name=re.compile("Workflow weekly class")).click()
    page.get_by_role("button", name="Edit schedule").click()
    page.get_by_label(re.compile("Apply changes to")).select_option("all")
    page.get_by_label(re.compile("Title")).fill("Edited weekly class")
    page.get_by_role("button", name="Save changes").click()
    series_count = page.evaluate("""() => JSON.parse(localStorage.getItem('timo-data-v1')).events.filter((item) => item.title === 'Edited weekly class').length""")
    assert series_count == 12
    page.get_by_role("button", name=re.compile("Edited weekly class")).click()
    page.get_by_role("button", name="Delete").click()
    page.locator(".confirm-delete select").select_option("all")
    page.get_by_role("button", name="Delete event").click()
    series_count = page.evaluate("""() => JSON.parse(localStorage.getItem('timo-data-v1')).events.filter((item) => item.title === 'Edited weekly class').length""")
    assert series_count == 0
    page.get_by_role("button", name="Week", exact=True).click()
    assert page.locator(".week-view").is_visible()
    page.get_by_role("button", name="Day", exact=True).click()
    assert page.locator(".day-view").is_visible()

    page.get_by_role("button", name="Expenses").first.click()
    page.get_by_role("heading", name="Expenses", exact=True, level=1).wait_for()
    audit_accessibility("expenses")
    inspect_layout("expenses")
    assert page.get_by_text("No expenses recorded yet").is_visible()
    page.get_by_role("button", name="Add expense").click()
    audit_accessibility("expense form")
    page.get_by_label(re.compile("Amount")).fill("12000")
    page.get_by_label(re.compile("What was it for")).fill("Workflow lunch")
    page.get_by_role("button", name="Add expense", exact=True).last.click()
    assert page.get_by_text("Workflow lunch").is_visible()
    page.reload(wait_until="networkidle")
    assert page.get_by_text("Workflow lunch").is_visible()

    search = page.get_by_role("textbox", name="Search tasks, events, topics, and expenses")
    search.fill("Workflow lunch")
    page.get_by_role("option", name=re.compile("Workflow lunch")).click()
    assert page.get_by_role("heading", name="Expenses", exact=True, level=1).is_visible()
    assert page.get_by_role("heading", name="Edit expense").is_visible()
    page.get_by_label(re.compile("Amount")).fill("15000")
    page.get_by_role("button", name="Save changes").click()
    assert page.locator(".transaction-list").get_by_text("Rp15.000", exact=True).is_visible()
    page.get_by_role("button", name="Delete Workflow lunch").click()
    page.get_by_role("button", name="Delete expense").click()
    assert page.get_by_text("Workflow lunch").count() == 0

    learn_modules = [
        {"title": "Logic Foundations", "description": "Build truth tables and reason carefully about statements.", "icon": "brain", "estimatedMinutes": 45},
        {"title": "Proof Techniques", "description": "Learn direct, contrapositive, and contradiction proofs.", "icon": "book", "estimatedMinutes": 60},
        {"title": "Sets and Relations", "description": "Work with sets, relations, and functions.", "icon": "layers", "estimatedMinutes": 50},
    ]
    learn_material = {
        "explanation": [
            "Propositional logic studies statements that are either true or false. Each statement is a proposition, and connectives combine propositions into larger expressions.",
            "A truth table lists every combination of truth values. It makes the meaning of a connective, such as and, or, and implication, completely explicit.",
            "Logical equivalence means two expressions always share the same truth value. Checking equivalence with truth tables is slow but reliable.",
        ],
        "keyPoints": [
            "A proposition has exactly one truth value.",
            "Conjunction is true only when both parts are true.",
            "Disjunction is true when at least one part is true.",
            "An implication is false only when the premise is true and the conclusion is false.",
        ],
        "examples": [
            {"title": "A simple conjunction", "body": "If A is true and B is false, then A and B is false because a conjunction needs both parts to be true."},
        ],
        "practice": [
            {"id": "q1", "question": "When is the implication A implies B false?", "options": ["A is true and B is false", "A is false and B is true", "Both are false", "Both are true"], "correctIndex": 0, "explanation": "An implication is only false when the premise is true but the conclusion is false."},
            {"id": "q2", "question": "How many rows does a truth table need for two propositions?", "options": ["Two", "Four", "Six", "Eight"], "correctIndex": 1, "explanation": "Two propositions each have two truth values, so the table needs 2 x 2 = 4 rows."},
        ],
        "resources": [
            {"title": "Introduction to propositional logic", "type": "Article", "reason": "A plain-language overview of propositions and connectives.", "query": "propositional logic introduction"},
            {"title": "Truth tables explained", "type": "Video", "reason": "Step-by-step walkthrough of constructing truth tables.", "query": "truth tables tutorial"},
        ],
    }
    material_mode = {"value": "ok"}
    roadmap_mode = {"value": "ok"}
    plan_mode = {"value": "error"}
    plan_strategy = "Start with steady progress on your next unfinished module, then protect one buffer block before the closest deadline. Keep sessions short enough to stay consistent."

    def fulfill_json(route, payload, status=200):
        route.fulfill(status=status, content_type="application/json", body=json.dumps(payload))

    def handle_roadmap(route):
        if roadmap_mode["value"] == "error":
            fulfill_json(route, {"error": "The AI roadmap service is unavailable right now."}, 502)
        else:
            fulfill_json(route, {"modules": learn_modules})
    page.route("**/api/learning/roadmap", handle_roadmap)
    def handle_material(route):
        if material_mode["value"] == "error":
            fulfill_json(route, {"error": "The AI study material service is unavailable right now."}, 502)
        else:
            fulfill_json(route, {"material": learn_material})
    page.route("**/api/learning/material", handle_material)
    chat_mode = {"value": "ok"}
    chat_reply = "A truth table checks every possible case, so you can compare the premise and conclusion directly."
    def handle_chat(route):
        if chat_mode["value"] == "error":
            fulfill_json(route, {"error": "The AI assistant is offline right now."}, 502)
        else:
            fulfill_json(route, {"reply": chat_reply})
    page.route("**/api/learning/chat", handle_chat)
    def handle_plan(route):
        if plan_mode["value"] == "error":
            fulfill_json(route, {"error": "The AI study planner is unavailable right now."}, 502)
            return
        body = route.request.post_data_json
        focus = [{"moduleId": module["id"], "reason": f"Keep momentum on {module['title']} while its progress is still fresh."} for module in body["modules"] if module["status"] != "Completed"][:2]
        fulfill_json(route, {"strategy": plan_strategy, "focus": focus})
    page.route("**/api/learning/plan", handle_plan)

    page.get_by_role("button", name="Learning Path").first.click()
    page.get_by_role("heading", name="Learning Path", exact=True, level=1).wait_for()
    audit_accessibility("learning empty")
    assert page.get_by_text("Your learning path starts with a goal").is_visible()
    assert page.get_by_role("button", name="Start Learning").first.is_visible()
    assert page.get_by_label("Overall progress: 0%").is_visible()
    inspect_layout("learning-empty")

    page.get_by_role("button", name="Start Learning").first.click()
    page.get_by_role("heading", name="Set your learning goal").wait_for()
    audit_accessibility("learning goal dialog")
    page.get_by_label("Learning topic").fill("Discrete Math")
    page.get_by_role("button", name="Show topic suggestions").click()
    assert page.get_by_role("listbox", name="Topic suggestions").is_visible()
    assert page.get_by_role("option", name="Discrete Math", exact=True).count() == 0
    page.get_by_role("button", name="Close topic suggestions").click()
    page.get_by_label("Learning purpose").fill("Understand logic and proof for my computer science course.")
    page.locator(".approach-option").filter(has_text="Guided Learning").click()
    roadmap_mode["value"] = "error"
    page.get_by_role("button", name="Generate learning path").click()
    page.get_by_role("alert").get_by_text("The AI roadmap service is unavailable right now.").wait_for()
    assert page.get_by_role("heading", name="Set your learning goal").is_visible()
    roadmap_mode["value"] = "ok"
    page.get_by_role("button", name="Generate learning path").click()
    page.get_by_role("heading", name="My Learning Path").wait_for()
    assert page.locator(".learning-path-list").get_by_text("Logic Foundations", exact=True).is_visible()
    assert page.locator(".learning-path-list").get_by_text("Proof Techniques", exact=True).is_visible()
    assert page.get_by_text("Guided Learning", exact=True).first.is_visible()
    assert page.get_by_text("0 topics", exact=True).first.is_visible()
    assert page.get_by_label("Overall progress: 0%").is_visible()
    audit_accessibility("learning path")
    inspect_layout("learning")

    page.get_by_role("button", name=re.compile("Active Learning")).click()
    assert page.get_by_text("Showing active and not started").is_visible()
    page.get_by_role("button", name=re.compile("Completed Topics")).click()
    assert page.get_by_text("Showing completed modules").is_visible()
    assert page.get_by_text("No completed modules yet").is_visible()
    page.locator(".filter-note").get_by_role("button", name="Show all").click()
    assert page.locator(".learning-path-list .path-item").count() == 3

    page.locator(".learning-path-list .path-item").first.get_by_role("button", name=re.compile("Start")).click()
    page.get_by_role("heading", name="Logic Foundations", level=1).wait_for()
    page.get_by_role("heading", name="Topic explanation").wait_for()
    assert page.get_by_role("heading", name="Key points").is_visible()
    assert page.get_by_role("heading", name="Examples", exact=True).is_visible()
    assert page.get_by_role("heading", name="Practice questions").is_visible()
    assert page.get_by_role("heading", name="Learning resources").is_visible()
    audit_accessibility("learning material")
    inspect_layout("learning-material")

    first_practice = page.locator(".practice-card").first
    first_practice.get_by_text("A is false and B is true").click()
    first_practice.get_by_role("button", name="Check answer").click()
    assert first_practice.get_by_text("Not quite yet.").is_visible()
    assert first_practice.get_by_text("An implication is only false", exact=False).is_visible()
    first_practice.get_by_role("button", name="Ask the assistant to explain").click()
    assert page.get_by_label("Ask the AI learning assistant").input_value().startswith("I chose")
    page.get_by_role("button", name="Send question").click()
    page.get_by_text("A truth table checks every possible case", exact=False).wait_for()

    chat_mode["value"] = "error"
    page.get_by_label("Ask the AI learning assistant").fill("Why do truth tables matter?")
    page.get_by_role("button", name="Send question").click()
    page.locator(".assistant-error[role='alert']").wait_for()
    assert page.get_by_text("The AI assistant is offline right now.").is_visible()
    chat_mode["value"] = "ok"
    page.locator(".assistant-error").get_by_role("button", name="Retry").click()
    page.get_by_text("A truth table checks every possible case", exact=False).first.wait_for()

    page.get_by_role("button", name="Mark module completed").click()
    assert page.get_by_text("Module completed. Your progress is saved.").is_visible()
    assert page.get_by_role("button", name="Back to learning path").is_visible()
    page.get_by_role("button", name="Back to learning path").click()
    page.get_by_role("heading", name="My Learning Path").wait_for()
    assert page.locator(".learning-path-list").get_by_text("Completed", exact=True).is_visible()
    assert page.get_by_text("1 topics", exact=True).first.is_visible() or page.get_by_text("1 topic", exact=True).first.is_visible()

    page.get_by_role("button", name="View Details").click()
    page.get_by_role("heading", name="Learning progress", exact=True).wait_for()
    assert page.locator(".progress-dialog-body").get_by_text("Overall progress").is_visible()
    assert page.get_by_text("Practice results", exact=True).is_visible()
    assert page.get_by_text("Completed modules", exact=True).is_visible()
    assert page.get_by_text("Learning history", exact=True).is_visible()
    assert page.get_by_text("Recommended next", exact=True).is_visible()
    assert page.get_by_text("Weekly trend", exact=True).is_visible()
    assert page.locator(".trend-day").count() == 7
    assert any(int(text) > 0 for text in page.locator(".trend-count").all_inner_texts())
    audit_accessibility("learning progress dialog")
    page.screenshot(path=str(OUT / "timo-learning-progress-dialog.png"), full_page=True)
    page.get_by_role("button", name="Close dialog").click()

    page.get_by_role("button", name="Edit learning goal").click()
    page.get_by_role("heading", name="Edit learning goal").wait_for()
    page.get_by_label("Learning purpose").fill("Master logic and proofs for university exams.")
    page.get_by_role("button", name="Save goal only").click()
    page.get_by_role("heading", name="My Learning Path").wait_for()
    edited_goal = page.evaluate("JSON.parse(localStorage.getItem('timo-data-v1'))")
    assert edited_goal["learningGoal"]["purpose"] == "Master logic and proofs for university exams."
    assert [module["title"] for module in edited_goal["learningPath"]] == ["Logic Foundations", "Proof Techniques", "Sets and Relations"]
    assert any(module["status"] == "Completed" for module in edited_goal["learningPath"])
    assert page.get_by_text("Master logic and proofs for university exams.", exact=True).first.is_visible()

    page.get_by_role("button", name="Edit learning goal").click()
    page.get_by_role("heading", name="Edit learning goal").wait_for()
    page.get_by_label("Learning purpose").fill("Master logic, proofs, and sets for university exams.")
    page.locator(".approach-option").filter(has_text="Flexible Learning").click()
    page.get_by_role("button", name="Save & regenerate path").click()
    page.get_by_role("heading", name="Edit learning goal").wait_for(state="hidden")
    page.get_by_role("heading", name="My Learning Path").wait_for()
    regenerated = page.evaluate("JSON.parse(localStorage.getItem('timo-data-v1'))")
    assert [module["title"] for module in regenerated["learningPath"]] == ["Logic Foundations", "Proof Techniques", "Sets and Relations"]
    assert next(module for module in regenerated["learningPath"] if module["title"] == "Logic Foundations")["status"] == "Completed"
    assert page.get_by_text("Master logic, proofs, and sets for university exams.", exact=True).first.is_visible()
    assert page.get_by_text("Flexible Learning", exact=True).first.is_visible()
    assert page.get_by_text("AI pick", exact=True).first.is_visible()

    page.get_by_role("button", name="View My Plan").click()
    page.get_by_role("heading", name="Smart study plan", exact=True).wait_for()
    page.get_by_role("alert").get_by_text("The AI study planner is unavailable right now.").wait_for()
    assert page.get_by_role("button", name="Try again").is_visible()
    plan_mode["value"] = "ok"
    page.get_by_role("button", name="Try again").click()
    page.get_by_text(plan_strategy, exact=True).wait_for()
    assert page.get_by_text("AI-assisted time blocking").is_visible()
    audit_accessibility("study plan dialog")
    page.screenshot(path=str(OUT / "timo-learning-study-plan.png"), full_page=True)
    plan_button = page.locator(".dialog-actions .button-primary")
    pre_plan = page.evaluate("JSON.parse(localStorage.getItem('timo-data-v1'))")
    if plan_button.is_enabled():
        plan_button.click()
        stored_after_plan = page.evaluate("JSON.parse(localStorage.getItem('timo-data-v1'))")
        previous_ids = {event["id"] for event in pre_plan["events"]}
        created_events = [event for event in stored_after_plan["events"] if event["id"] not in previous_ids]
        study_events = [event for event in created_events if str(event["title"]).startswith("Study:")]
        assert study_events
        assert all(event["type"] == "Study" for event in study_events)
        assert all(event.get("learningModuleId") or event.get("taskId") for event in study_events)
        assert all(any(original["id"] == event["id"] and original["date"] == event["date"] for original in pre_plan["events"]) for event in pre_plan["events"])
        first_session = study_events[0]
        page.get_by_role("button", name="Calendar", exact=True).first.click()
        page.get_by_role("heading", name="Calendar", exact=True, level=1).wait_for()
        select_calendar_date(first_session["date"])
        assert page.get_by_text(first_session["title"], exact=True).first.is_visible()
    else:
        page.get_by_role("button", name="Not now").click()

    page.get_by_role("button", name="Home", exact=True).first.click()
    page.get_by_role("heading", name=re.compile(r"Good (?:morning|afternoon|evening)")).wait_for()
    page.locator(".learning-progress-card").get_by_text("Proof Techniques", exact=True).wait_for()
    assert page.get_by_role("button", name="Continue Learning").is_visible()

    page.get_by_role("button", name="Learning Path", exact=True).first.click()
    page.get_by_role("heading", name="My Learning Path").wait_for()
    material_mode["value"] = "error"
    page.locator(".learning-path-list .path-item").nth(1).get_by_role("button", name=re.compile("Start")).click()
    page.get_by_role("heading", name="Proof Techniques", level=1).wait_for()
    error_alert = page.locator(".material-error").get_by_role("alert")
    error_alert.wait_for()
    assert page.get_by_text("The AI study material service is unavailable right now.").is_visible()
    material_mode["value"] = "ok"
    page.get_by_role("button", name="Try again").click()
    page.get_by_role("heading", name="Topic explanation").wait_for()
    page.get_by_role("button", name="Back to learning path").click()

    search = page.get_by_role("textbox", name="Search tasks, events, topics, and expenses")
    search.fill("Logic Foundations")
    page.get_by_role("option", name=re.compile("Logic Foundations")).click()
    page.get_by_role("heading", name="Logic Foundations", level=1).wait_for()
    page.reload(wait_until="networkidle")
    page.get_by_role("heading", name="My Learning Path").wait_for()
    assert page.locator(".learning-path-list").get_by_text("Logic Foundations", exact=True).is_visible()
    assert page.locator(".learning-path-list").get_by_text("Completed", exact=True).is_visible()
    assert page.get_by_text("1 topics", exact=True).first.is_visible() or page.get_by_text("1 topic", exact=True).first.is_visible()


    page.get_by_role("button", name="Settings", exact=True).click()
    page.get_by_role("heading", name="Settings", level=1).wait_for()
    audit_accessibility("settings")
    inspect_layout("settings")

    # Verify empty profile state (no dummy data) and profile save/validation
    assert page.get_by_label("Full Name").input_value() == ""
    assert page.get_by_label("Email Address").input_value() == ""
    page.get_by_label("Full Name").fill("Test Student")
    page.get_by_label("Email Address").fill("not-an-email")
    page.get_by_role("button", name="Save changes").first.click()
    assert page.get_by_text("Enter a valid email address or leave this field empty.").is_visible()
    page.get_by_label("Email Address").fill("student@example.edu")
    page.get_by_label("Bio").fill("Studying computer science.")
    page.get_by_role("button", name="Save changes").first.click()
    page.get_by_text("Your settings have been saved.").wait_for()

    # Check all 9 Settings categories + Appearance dark mode, Indonesian language, and Week view integration
    for cat in ["Account & Security", "Notifications", "Appearance", "AI Preferences", "Calendar & Schedule", "Privacy & Data", "Help & Support", "About Timo"]:
        page.get_by_role("button", name=cat, exact=True).click()
        page.get_by_role("heading", name=cat, level=2).first.wait_for()
        audit_accessibility(f"settings-{cat.lower().replace(' ', '-')}")

    page.get_by_role("button", name="About Timo", exact=True).click()
    assert page.get_by_text("A Better Way to Manage Your Day.").is_visible()
    assert page.get_by_text("v1.0.0").is_visible()

    page.get_by_role("button", name="Help & Support", exact=True).click()
    page.get_by_role("button", name="Check server status").click()
    page.get_by_text("API server is reachable (HTTP 200 OK).").wait_for()

    page.get_by_role("button", name="Calendar & Schedule", exact=True).click()
    page.locator("label").filter(has_text="Week").first.click()
    page.get_by_role("button", name="Save changes").last.click()
    page.get_by_text("Your settings have been saved.").wait_for()

    page.get_by_role("button", name="Appearance", exact=True).click()
    page.locator(".settings-option-card").filter(has_text="Dark").click()
    page.locator(".settings-option-card").filter(has_text="Bahasa Indonesia").click()
    page.get_by_role("button", name="Simpan perubahan").last.click()
    page.get_by_role("heading", name="Pengaturan", level=1).wait_for()
    assert page.locator(".theme-dark").count() == 1
    audit_accessibility("dark appearance")
    page.set_viewport_size({"width": 390, "height": 844})
    audit_accessibility("dark appearance on mobile")
    page.set_viewport_size({"width": 1440, "height": 900})

    # Switch back to Light + English and verify persistence + Calendar Week default
    page.get_by_role("button", name="Tampilan", exact=True).click()
    page.locator(".settings-option-card").filter(has_text="Light").click()
    page.locator(".settings-option-card").filter(has_text="English").click()
    page.get_by_role("button", name="Save changes").last.click()
    page.get_by_role("heading", name="Settings", level=1).wait_for()

    page.reload(wait_until="networkidle")
    assert page.get_by_role("button", name=re.compile("Open Test Student and settings")).is_visible()

    page.get_by_role("button", name="Calendar", exact=True).first.click()
    assert page.locator(".week-view").is_visible()

    page.get_by_role("button", name="Settings", exact=True).click()
    page.get_by_role("button", name="Account & Security", exact=True).click()
    page.get_by_role("button", name="Delete account & data").click()
    page.get_by_role("heading", name="Permanently delete your Timo data?").wait_for()
    delete_btn = page.get_by_role("button", name="Permanently delete everything")
    assert delete_btn.is_disabled()
    page.get_by_label(re.compile("I understand that all my local Timo data")).check()
    page.get_by_label(re.compile("Type DELETE to confirm")).fill("DELETE")
    assert delete_btn.is_enabled()
    delete_btn.click()
    cleared = page.evaluate("JSON.parse(localStorage.getItem('timo-data-v1'))")
    assert not cleared["tasks"] and not cleared["events"] and not cleared["topics"] and not cleared["expenses"]
    assert cleared["learningGoal"] is None and not cleared["learningPath"] and not cleared["learningMaterials"] and not cleared["practiceAttempts"]
    assert cleared["settings"]["displayName"] == "" and cleared["settings"]["email"] == ""
    page.get_by_role("button", name="Home", exact=True).click()
    page.get_by_text("No activities yet").wait_for()
    assert page.get_by_text("No activities yet").is_visible()

    assert errors == [], f"Browser reported errors: {errors}"
    browser.close()
print("Browser workflows passed: task CRUD/completion, calendar views, expenses, search, learning, settings, persistence, and responsive widths.")
