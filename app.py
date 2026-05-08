from flask import Flask, render_template, request, redirect, url_for, session, jsonify
import json
import os
import uuid
from datetime import datetime

app = Flask(__name__)
app.secret_key = 'finance_tracker_secret_key_123'
DATA_FILE = 'database.json'

def load_db():
    if not os.path.exists(DATA_FILE):
        return {"users": {}, "transactions": {}}
    try:
        with open(DATA_FILE, 'r') as f:
            return json.load(f)
    except:
        return {"users": {}, "transactions": {}}

def save_db(data):
    with open(DATA_FILE, 'w') as f:
        json.dump(data, f, indent=4)

@app.route('/')
def index():
    if 'username' not in session:
        return redirect(url_for('login'))
    return render_template('index.html', username=session['username'])

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        username = request.form.get('username', '').strip()
        password = request.form.get('password', '').strip()
        
        db = load_db()
        if username in db['users'] and db['users'][username] == password:
            session['username'] = username
            return redirect(url_for('index'))
        return render_template('login.html', error="Invalid username or password")
    return render_template('login.html')

@app.route('/signup', methods=['GET', 'POST'])
def signup():
    if request.method == 'POST':
        username = request.form.get('username', '').strip()
        password = request.form.get('password', '').strip()
        
        if not username or not password:
            return render_template('login.html', error="Fields cannot be empty", active_tab="signup")
            
        db = load_db()
        if username in db['users']:
            return render_template('login.html', error="Username already taken", active_tab="signup")
            
        db['users'][username] = password
        db['transactions'][username] = []
        save_db(db)
        return render_template('login.html', success="Account created! Please log in.")
    return render_template('login.html', active_tab="signup")

@app.route('/logout')
def logout():
    session.pop('username', None)
    return redirect(url_for('login'))

# API ENDPOINTS FOR AJAX
@app.route('/api/transactions', methods=['GET'])
def get_transactions():
    if 'username' not in session:
        return jsonify({"error": "Unauthorized"}), 401
    db = load_db()
    user_txs = db['transactions'].get(session['username'], [])
    return jsonify(user_txs)

@app.route('/api/transactions', methods=['POST'])
def add_transaction():
    if 'username' not in session:
        return jsonify({"error": "Unauthorized"}), 401
    data = request.json
    db = load_db()
    
    new_tx = {
        "id": str(uuid.uuid4()),
        "type": data.get('type'),
        "category": data.get('category'),
        "amount": float(data.get('amount', 0)),
        "description": data.get('description', ''),
        "date": data.get('date', datetime.now().strftime('%Y-%m-%d'))
    }
    
    if session['username'] not in db['transactions']:
        db['transactions'][session['username']] = []
        
    db['transactions'][session['username']].insert(0, new_tx)
    save_db(db)
    return jsonify(new_tx)

@app.route('/api/transactions/<tx_id>', methods=['PUT'])
def edit_transaction(tx_id):
    if 'username' not in session:
        return jsonify({"error": "Unauthorized"}), 401
    data = request.json
    db = load_db()
    user_txs = db['transactions'].get(session['username'], [])
    
    for tx in user_txs:
        if tx['id'] == tx_id:
            tx['type'] = data.get('type', tx['type'])
            tx['category'] = data.get('category', tx['category'])
            tx['amount'] = float(data.get('amount', tx['amount']))
            tx['description'] = data.get('description', tx['description'])
            tx['date'] = data.get('date', tx['date'])
            break
            
    save_db(db)
    return jsonify({"success": True})

@app.route('/api/transactions/<tx_id>', methods=['DELETE'])
def delete_transaction(tx_id):
    if 'username' not in session:
        return jsonify({"error": "Unauthorized"}), 401
    db = load_db()
    user_txs = db['transactions'].get(session['username'], [])
    
    db['transactions'][session['username']] = [tx for tx in user_txs if tx['id'] != tx_id]
    save_db(db)
    return jsonify({"success": True})

@app.route('/api/transactions/reset', methods=['POST'])
def reset_tracker():
    if 'username' not in session:
        return jsonify({"error": "Unauthorized"}), 401
    db = load_db()
    db['transactions'][session['username']] = []
    save_db(db)
    return jsonify({"success": True})

if __name__ == '__main__':
    app.run(debug=True, port=5000)