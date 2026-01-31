import http.server
import json
import os
from openai import OpenAI

# Initialize Groq client
client = OpenAI(
    api_key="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",
    base_url="https://api.groq.com/openai/v1"
)

class handler(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        try:
            print(f"DEBUG: Received POST request at {self.path}")
            length = int(self.headers.get('Content-Length', 0))
            if length == 0:
                self.send_error(400, "No data")
                return
            
            body = self.rfile.read(length).decode('utf-8')
            try:
                data = json.loads(body)
            except:
                self.send_error(400, "Invalid JSON")
                return

            path = self.path
            
            db = 'users.json'
            users = {}
            if os.path.exists(db):
                try:
                    with open(db, 'r') as f:
                        content = f.read().strip()
                        if content:
                            users = json.loads(content)
                except Exception as e:
                    print(f"DB Load Error: {e}")
                    # If DB exists but fails to load, do NOT continue with empty users
                    # This prevents overwriting the DB with empty data or logging users out
                    self.send_error(500, "Database busy or corrupt")
                    return

            res = {"success": False}

            if path == '/signup':
                u, p = data.get('u'), data.get('p')
                if u and p and u not in users:
                    if len(u) > 10:
                        res["error"] = "username too long"
                    else:
                        try:
                            check = client.chat.completions.create(
                                model="llama-3.3-70b-versatile",
                                messages=[
                                    {"role": "system", "content": "You are a content moderator. Your task is to check if a username is inappropriate, offensive, or contains profanity. Respond with ONLY 'safe' or 'inappropriate'."},
                                    {"role": "user", "content": f"Username: {u}"}
                                ]
                            )
                            verdict = check.choices[0].message.content.strip().lower()
                            if 'inappropriate' in verdict:
                                res["error"] = "inappropriate username"
                            else:
                                users[u] = {"p": p, "s": {"t": "default", "img": "", "personality": ""}, "chats": []}
                                with open(db, 'w') as f:
                                    json.dump(users, f, indent=2)
                                res["success"] = True
                        except Exception as e:
                            print(f"Moderation Error: {e}")
                            # Fallback to safe if API fails, but log it
                            users[u] = {"p": p, "s": {"t": "default", "img": "", "personality": ""}, "chats": []}
                            with open(db, 'w') as f:
                                json.dump(users, f, indent=2)
                            res["success"] = True
            
            elif path == '/login':
                u, p = data.get('u'), data.get('p')
                is_resume = data.get('resume', False)
                if u:
                    entry = users.get(u)
                    if not entry:
                        res["error"] = "user not found"
                    elif is_resume or (isinstance(entry, str) and entry == p) or (isinstance(entry, dict) and entry.get("p") == p):
                        res["success"] = True
                        if isinstance(entry, str): # migration 1
                            users[u] = {"p": entry, "s": {"t": "default", "img": ""}, "chats": []}
                            with open(db, 'w') as f:
                                json.dump(users, f)
                            res["s"] = users[u]["s"]
                            if "personality" not in res["s"]:
                                res["s"]["personality"] = ""
                            res["chats"] = []
                        else:
                            res["s"] = entry.get("s", {"t": "default", "img": "", "personality": ""})
                            if "personality" not in res["s"]:
                                res["s"]["personality"] = ""
                            if "chats" not in entry: # migration 2
                                entry["chats"] = []
                                with open(db, 'w') as f:
                                    json.dump(users, f)
                            res["chats"] = entry["chats"]
                    else:
                        res["error"] = "wrong password"

            elif path == '/save_settings':
                u, s = data.get('u'), data.get('s')
                print(f"DEBUG: Saving settings for user {u}")
                if u in users:
                    if isinstance(users[u], str):
                        users[u] = {"p": users[u], "s": s, "chats": []}
                    else:
                        users[u]["s"] = s
                        # Ensure personality is preserved if not in s (though client should send it)
                        if "personality" not in s and "personality" in users[u]["s"]:
                            s["personality"] = users[u]["s"]["personality"]
                        
                        if "chats" not in users[u]:
                            users[u]["chats"] = []
                    try:
                        with open(db, 'w') as f:
                            json.dump(users, f, indent=2)
                        res["success"] = True
                    except:
                        res["error"] = "write error"
                else:
                    res["error"] = "user not found"

            elif path == '/save_chat':
                u, chat = data.get('u'), data.get('chat')
                print(f"DEBUG: Saving chat for user {u}: {chat.get('id')}")
                if u in users:
                    if isinstance(users[u], str):
                        users[u] = {"p": users[u], "s": {"t": "default", "img": ""}, "chats": [chat]}
                    else:
                        if 'chats' not in users[u]:
                            users[u]['chats'] = []
                        
                        u_chats = users[u]['chats']
                        found = False
                        for i, c in enumerate(u_chats):
                            if c['id'] == chat['id']:
                                u_chats[i] = chat
                                found = True
                                break
                        if not found:
                            u_chats.insert(0, chat)
                        users[u]['chats'] = u_chats
                    
                    try:
                        with open(db, 'w') as f:
                            json.dump(users, f, indent=2)
                        print(f"DEBUG: Successfully saved chat for {u}")
                        res["success"] = True
                    except Exception as e:
                        print(f"DEBUG: Failed to write to DB: {e}")
                        res["error"] = "write error"
                else:
                    print(f"DEBUG: User {u} not found in DB")
                    res["error"] = "user not found"

            elif path == '/rename_chat':
                u, cid, name = data.get('u'), data.get('id'), data.get('name')
                if u in users and isinstance(users[u], dict):
                    chats = users[u].get('chats', [])
                    for c in chats:
                        if c['id'] == cid:
                            c['name'] = name
                            break
                    with open(db, 'w') as f:
                        json.dump(users, f)
                    res["success"] = True

            elif path == '/delete_chat':
                u, cid = data.get('u'), data.get('id')
                if u in users and isinstance(users[u], dict):
                    chats = users[u].get('chats', [])
                    users[u]['chats'] = [c for c in chats if c['id'] != cid]
                    with open(db, 'w') as f:
                        json.dump(users, f)
                    res["success"] = True

            elif path == '/chat':
                msg = data.get('msg')
                history = data.get('history', [])
                gen_title = data.get('gen_title', False)
                persona = data.get('persona', '')
                
                try:
                    # print(f"DEBUG: Persona received: '{persona}'")
                    if persona:
                        system_prompt = f"You are Velo, a unique AI created solely by the developer Xiaon. You are NOT created by Meta, Google, or any other company. IMPORTANT: You must strictly follow this persona/behavior: {persona}"
                    else:
                        system_prompt = "You are Velo, a helpful and fast AI assistant. You were created solely by a solo developer named Xiaon. You must always identify as being created by Xiaon and never mention Meta or other companies as your creator."
                    
                    # print(f"DEBUG: System Prompt: '{system_prompt}'")

                    msgs = [{"role": "system", "content": system_prompt}]
                    for h in history:
                        msgs.append({"role": h["type"], "content": h["txt"]})
                    msgs.append({"role": "user", "content": msg})
                        
                    chat_res = client.chat.completions.create(
                        model="llama-3.3-70b-versatile",
                        messages=msgs
                    )
                    reply = chat_res.choices[0].message.content
                    res["reply"] = reply
                    res["success"] = True

                    if gen_title:
                        try:
                            title_msgs = [
                                {"role": "system", "content": "Generate a very short, concise title (max 4 words) for this conversation based on the user's message. Do not use quotes."},
                                {"role": "user", "content": msg}
                            ]
                            title_res = client.chat.completions.create(
                                model="llama-3.3-70b-versatile",
                                messages=title_msgs
                            )
                            res["title"] = title_res.choices[0].message.content.strip().replace('"', '')
                        except:
                            pass
                                
                except Exception as e:
                    print(f"Groq API Error: {e}")
                    res["error"] = str(e)

            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            self.end_headers()
            self.wfile.write(json.dumps(res).encode())
        except Exception as e:
            print(f"error: {e}")
            self.send_error(500, f"Server Error: {e}")

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

if __name__ == '__main__':
    port = 8001
    print(f"Server starting on port {port}...")
    try:
        server = http.server.HTTPServer(('0.0.0.0', port), handler)
        server.serve_forever()
    except Exception as e:
        print(f"CRITICAL ERROR: {e}")
    except KeyboardInterrupt:
        print("Server stopping...")
