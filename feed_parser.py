import urllib.request
import xml.etree.ElementTree as ET
import re
import html
import hashlib

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# Fallback mockup data in case the network call fails or for local offline development.
FALLBACK_NOTES = [
    {
        "id": "mock-1",
        "date": "June 15, 2026",
        "timestamp": "2026-06-15T00:00:00-07:00",
        "category": "Feature",
        "content": "<p>Use Gemini Cloud Assist to analyze your SQL queries and receive recommendations to <a href=\"https://docs.cloud.google.com/bigquery/docs/use-cloud-assist#optimize-query\">optimize query performance in BigQuery</a>. This feature is available to customers who use BigQuery editions. This feature is in Preview.</p>",
        "link": "https://docs.cloud.google.com/bigquery/docs/release-notes#June_15_2026"
    },
    {
        "id": "mock-2",
        "date": "June 15, 2026",
        "timestamp": "2026-06-15T00:00:00-07:00",
        "category": "Issue",
        "content": "<p>Support for configuring daily token quotas for BigQuery generative AI functions has been temporarily disabled. We are working to restore this feature as soon as possible.</p>",
        "link": "https://docs.cloud.google.com/bigquery/docs/release-notes#June_15_2026"
    },
    {
        "id": "mock-3",
        "date": "June 15, 2026",
        "timestamp": "2026-06-15T00:00:00-07:00",
        "category": "Feature",
        "content": "<p>You can resize the width of table columns in BigQuery Studio for BigQuery listings such as datasets, repositories, job history, and connections. To resize a column, hover over the column divider and drag it to your preferred width.</p>",
        "link": "https://docs.cloud.google.com/bigquery/docs/release-notes#June_15_2026"
    },
    {
        "id": "mock-4",
        "date": "June 12, 2026",
        "timestamp": "2026-06-12T00:00:00-07:00",
        "category": "Feature",
        "content": "<p><a href=\"https://docs.cloud.google.com/bigquery/docs/generative-ai-overview\">BigQuery AI functions</a> can use <a href=\"https://docs.cloud.google.com/bigquery/docs/work-with-objectref\"><code>ObjectRef</code> values</a> directly as input, without calling the <code>OBJ.GET_ACCESS_URL</code> function. This feature is generally available (GA).</p>",
        "link": "https://docs.cloud.google.com/bigquery/docs/release-notes#June_12_2026"
    },
    {
        "id": "mock-5",
        "date": "June 11, 2026",
        "timestamp": "2026-06-11T00:00:00-07:00",
        "category": "Feature",
        "content": "<p>You can <a href=\"https://docs.cloud.google.com/bigquery/docs/use-cloud-assist#administer_bigquery\">monitor performance, analyze capacity, and optimize costs with Gemini Cloud Assist in BigQuery</a>. This feature is in Preview.</p>",
        "link": "https://docs.cloud.google.com/bigquery/docs/release-notes#June_11_2026"
    }
]

def clean_html_to_text(html_str):
    """Convert HTML snippet to plain text for search indexing and tweet drafting."""
    # Replace common formatting
    s = html_str.replace('<p>', '\n').replace('</p>', '\n')
    s = s.replace('<br>', '\n').replace('<br/>', '\n')
    s = s.replace('<li>', '\n- ').replace('</li>', '')
    s = s.replace('<strong>', '').replace('</strong>', '')
    s = s.replace('<code>', '`').replace('</code>', '`')
    
    # Extract links if any: e.g. <a href="url">text</a> -> text (url)
    s = re.sub(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', r'\2 (\1)', s)
    
    # Strip remaining HTML tags
    s = re.sub(r'<[^>]+>', '', s)
    s = html.unescape(s)
    # Remove multiple spaces/newlines
    s = re.sub(r'[ \t]+', ' ', s)
    s = re.sub(r'\n+', '\n', s).strip()
    return s

def draft_tweet(category, date, raw_content, link):
    """Generate a clean initial draft for a Tweet under 280 characters."""
    plain_text = clean_html_to_text(raw_content)
    
    # Remove URLs in parentheses from the plain text description to make it concise
    plain_text_clean = re.sub(r'\s*\(\s*https?://\S+\s*\)', '', plain_text)
    
    prefix = f"📢 BigQuery Update [{category}]: "
    suffix = f"\n\n🔗 {link} #BigQuery #GoogleCloud"
    
    # Calculate available space
    # In Twitter, link characters are usually counted as 23 characters, but let's just do a conservative length check
    # Max length = 280.
    # Suffix length = length of prefix + length of suffix
    # Let's see: 280 - len(prefix) - 23 (for link) - 26 (for hashtags and spacing) approx = 210 chars available.
    max_desc_len = 280 - len(prefix) - 30 - len(" #BigQuery #GoogleCloud")
    
    if len(plain_text_clean) > max_desc_len:
        description = plain_text_clean[:max_desc_len - 3] + "..."
    else:
        description = plain_text_clean
        
    return f"{prefix}{description}{suffix}"

def parse_entry_content(date, content_html, link):
    """Splits an entry's HTML content by <h3> tags and returns a list of update objects."""
    h3_matches = list(re.finditer(r'<h3[^>]*>(.*?)</h3>', content_html, re.IGNORECASE))
    
    updates = []
    if not h3_matches:
        # If no h3 tags, treat the entire content as a single update with category "Update"
        plain_desc = clean_html_to_text(content_html)
        content_hash = hashlib.md5(content_html.encode('utf-8')).hexdigest()[:8]
        entry_id = f"bq-{date.replace(' ', '-').lower()}-{content_hash}"
        
        updates.append({
            "id": entry_id,
            "date": date,
            "category": "Update",
            "content": content_html.strip(),
            "plain_text": plain_desc,
            "link": link,
            "suggested_tweet": draft_tweet("Update", date, content_html, link)
        })
        return updates
        
    for i, match in enumerate(h3_matches):
        category = match.group(1).strip()
        # Clean potential tags inside H3
        category = re.sub(r'<[^>]+>', '', category).capitalize()
        
        start_idx = match.end()
        end_idx = h3_matches[i+1].start() if i + 1 < len(h3_matches) else len(content_html)
        sub_content = content_html[start_idx:end_idx].strip()
        
        content_hash = hashlib.md5(sub_content.encode('utf-8')).hexdigest()[:8]
        update_id = f"bq-{date.replace(' ', '-').lower()}-{category.lower()}-{content_hash}"
        plain_desc = clean_html_to_text(sub_content)
        
        updates.append({
            "id": update_id,
            "date": date,
            "category": category,
            "content": sub_content,
            "plain_text": plain_desc,
            "link": link,
            "suggested_tweet": draft_tweet(category, date, sub_content, link)
        })
        
    return updates

def fetch_release_notes():
    """Fetches the official XML feed and parses it into a list of updates."""
    try:
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
            
        root = ET.fromstring(xml_data)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = root.findall('atom:entry', ns)
        all_updates = []
        
        for entry in entries:
            title = entry.find('atom:title', ns).text.strip()
            updated = entry.find('atom:updated', ns).text.strip()
            content = entry.find('atom:content', ns).text
            link_elem = entry.find('atom:link', ns)
            link = link_elem.attrib.get('href') if link_elem is not None else FEED_URL
            
            # Splitting entry content by H3s
            entry_updates = parse_entry_content(title, content, link)
            
            for update in entry_updates:
                update["timestamp"] = updated
                all_updates.append(update)
                
        # Sort updates by date descending (using timestamp)
        all_updates.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
        return all_updates
        
    except Exception as e:
        print(f"Error fetching release notes: {e}. Returning fallback data.")
        # Enhance fallback with calculated values
        fallback_data = []
        for note in FALLBACK_NOTES:
            note_copy = note.copy()
            note_copy["plain_text"] = clean_html_to_text(note_copy["content"])
            note_copy["suggested_tweet"] = draft_tweet(
                note_copy["category"], 
                note_copy["date"], 
                note_copy["content"], 
                note_copy["link"]
            )
            fallback_data.append(note_copy)
        return fallback_data
