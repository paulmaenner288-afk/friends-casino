# Lokaler Test-Server: liefert die App aus und spielt die Ranglisten-API des Workers nach.
# Aufruf: /usr/bin/ruby server/dev-server.rb <ordner-der-app> [port]
# Daten landen in <ordner-der-app>/../casino-dev-db.json

require 'webrick'
require 'json'
require 'digest'
require 'securerandom'
require 'openssl'
require 'tempfile'

ROOT = File.expand_path(ARGV[0] || Dir.pwd)
PORT = (ARGV[1] || 8770).to_i
DB_FILE = File.join(File.dirname(ROOT), 'casino-dev-db.json')
DB = File.exist?(DB_FILE) ? JSON.parse(File.read(DB_FILE)) : {}
DUELS_FILE = File.join(File.dirname(ROOT), 'casino-dev-duels.json')
DUELS = File.exist?(DUELS_FILE) ? JSON.parse(File.read(DUELS_FILE)) : {}
LOCK = Mutex.new
ID_RE = /\A[a-z0-9]{8,40}\z/
MACHINES = %w[fortune pirates gems neon].freeze
DUEL_BETS = [10, 50, 100, 500, 1000].freeze
DUEL_EXPIRE = 7 * 86_400_000
ADMIN_FILE = File.join(File.dirname(ROOT), 'casino-dev-admin.json')
FRIENDS_FILE = File.join(File.dirname(ROOT), 'casino-dev-friends.json')
FRIENDS = File.exist?(FRIENDS_FILE) ? JSON.parse(File.read(FRIENDS_FILE)) : []

def persist_friends
  File.write(FRIENDS_FILE, JSON.pretty_generate(FRIENDS))
end

# Geschenke vom Casino: [{ id, pid, amount, message, sender, created, redeemed }]
GIFTS_FILE = File.join(File.dirname(ROOT), 'casino-dev-gifts.json')
GIFTS = File.exist?(GIFTS_FILE) ? JSON.parse(File.read(GIFTS_FILE)) : []

def persist_gifts
  File.write(GIFTS_FILE, JSON.pretty_generate(GIFTS))
end

POKER_FILE = File.join(File.dirname(ROOT), 'casino-dev-poker.json')
POKER = File.exist?(POKER_FILE) ? JSON.parse(File.read(POKER_FILE)) : {}
JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc'
POKER_CMDS = %w[join decline start fold check call raise allin back rebuy leave].freeze

def persist_poker
  File.write(POKER_FILE, JSON.generate(POKER))
end

# Die Poker-Engine ist JavaScript (js/games/mp-engine.js) – lokal führt sie jsc aus.
def run_engine(input)
  f = Tempfile.new(['mp', '.json'])
  f.write(JSON.generate(input))
  f.close
  out = IO.popen([JSC, '-m', File.join(ROOT, 'server', 'mp-cli.js'), '--', f.path], &:read)
  JSON.parse(out)
ensure
  f&.unlink
end

def invite_code(token_hash)
  Digest::SHA256.hexdigest("#{token_hash}:invite")[0, 12]
end

def admin_row
  File.exist?(ADMIN_FILE) ? JSON.parse(File.read(ADMIN_FILE)) : nil
end

def pbkdf2(password, salt_hex)
  OpenSSL::PKCS5.pbkdf2_hmac(password, [salt_hex].pack('H*'), 100_000, 32, 'sha256').unpack1('H*')
end

def persist
  File.write(DB_FILE, JSON.pretty_generate(DB))
end

def persist_duels
  File.write(DUELS_FILE, JSON.pretty_generate(DUELS))
end

def now_ms
  (Time.now.to_f * 1000).to_i
end

class Api < WEBrick::HTTPServlet::AbstractServlet
  def cors(res)
    res['Access-Control-Allow-Origin'] = '*'
    res['Access-Control-Allow-Methods'] = 'GET, PUT, POST, DELETE, OPTIONS'
    res['Access-Control-Allow-Headers'] = 'Content-Type, X-Token, X-Player'
    res['Cache-Control'] = 'no-store'
  end

  def json(res, status, obj)
    cors(res)
    res.status = status
    res['Content-Type'] = 'application/json; charset=utf-8'
    res.body = JSON.generate(obj)
  end

  def public_row(p)
    { id: p['id'], name: p['name'], chips: p['chips'], info: p['info'], updated: p['updated'] }
  end

  def auth(req)
    id = req['X-Player'].to_s
    p = DB[id]
    return nil unless ID_RE.match?(id) && p && p['token'] == Digest::SHA256.hexdigest(req['X-Token'].to_s)
    p
  end

  def body_of(req)
    b = JSON.parse(req.body || '{}') rescue nil
    b.is_a?(Hash) ? b : nil
  end

  def valid_score(v, bet, spins)
    v.is_a?(Integer) && v >= 0 && v <= bet * spins * 5000
  end

  def duel_view(d, me)
    t = now_ms
    status = d['status'] == 'open' && t - d['created'] > DUEL_EXPIRE ? 'expired' : d['status']
    hide = d['b'] == me && d['status'] == 'open'
    { id: d['id'], from: d['a'], fromName: DB.dig(d['a'], 'name') || '?', to: d['b'], toName: DB.dig(d['b'], 'name') || '?',
      machine: d['machine'], bet: d['bet'], spins: d['spins'], status: status,
      fromScore: hide ? nil : d['a_score'], toScore: d['b_score'], created: d['created'], updated: d['updated'] }
  end

  def duels_route(req, res)
    me = auth(req)
    return json(res, 403, { error: 'token' }) unless me
    path = req.path
    if path == '/api/duels' && req.request_method == 'GET'
      since = now_ms - 14 * 86_400_000
      list = LOCK.synchronize { DUELS.values.select { |d| (d['a'] == me['id'] || d['b'] == me['id']) && d['created'] > since } }
      list = list.sort_by { |d| -d['created'] }.first(40)
      return json(res, 200, { duels: list.map { |d| duel_view(d, me['id']) }, now: now_ms })
    end
    if path == '/api/duel' && req.request_method == 'POST'
      b = body_of(req)
      return json(res, 400, { error: 'body' }) unless b
      to = b['to'].to_s
      return json(res, 400, { error: 'to' }) if !ID_RE.match?(to) || to == me['id']
      return json(res, 400, { error: 'rules' }) unless MACHINES.include?(b['machine']) && DUEL_BETS.include?(b['bet']) && b['spins'] == 10
      return json(res, 400, { error: 'score' }) unless valid_score(b['score'], b['bet'], b['spins'])
      return json(res, 404, { error: 'unknown' }) unless DB[to]
      id = SecureRandom.hex(12)
      LOCK.synchronize do
        open = DUELS.values.count { |d| d['a'] == me['id'] && d['status'] == 'open' }
        return json(res, 429, { error: 'too-many' }) if open >= 20
        t = now_ms
        DUELS[id] = { 'id' => id, 'a' => me['id'], 'b' => to, 'machine' => b['machine'], 'bet' => b['bet'], 'spins' => b['spins'],
                      'a_score' => b['score'], 'b_score' => nil, 'status' => 'open', 'created' => t, 'updated' => t }
        persist_duels
      end
      return json(res, 200, { ok: true, id: id })
    end
    if (m = %r{\A/api/duel/([a-z0-9]{8,40})\z}.match(path)) && req.request_method == 'PUT'
      b = body_of(req)
      return json(res, 400, { error: 'body' }) unless b
      LOCK.synchronize do
        d = DUELS[m[1]]
        return json(res, 404, { error: 'unknown' }) unless d && d['b'] == me['id']
        return json(res, 409, { error: 'closed' }) if d['status'] != 'open' || now_ms - d['created'] > DUEL_EXPIRE
        if b['decline'] == true
          d['status'] = 'declined'
        else
          return json(res, 400, { error: 'score' }) unless valid_score(b['score'], d['bet'], d['spins'])
          d['b_score'] = b['score']
          d['status'] = 'done'
        end
        d['updated'] = now_ms
        persist_duels
        return json(res, 200, { duel: duel_view(d, me['id']) })
      end
    end
    json(res, 404, { error: 'not found' })
  end

  # ---------- Freundschaften (wie im Worker)
  def pair(x, y)
    FRIENDS.select { |f| (f['a'] == x && f['b'] == y) || (f['a'] == y && f['b'] == x) }
  end

  def make_friends(x, y)
    FRIENDS.reject! { |f| (f['a'] == x && f['b'] == y) || (f['a'] == y && f['b'] == x) }
    FRIENDS << { 'a' => x, 'b' => y, 'status' => 'friends', 'created' => now_ms }
  end

  def friendships_route(req, res)
    me = auth(req)
    return json(res, 403, { error: 'token' }) unless me
    my = me['id']
    path = req.path
    meth = req.request_method
    LOCK.synchronize do
      if path == '/api/friendships' && meth == 'GET'
        friends = []
        incoming = []
        outgoing = []
        FRIENDS.select { |f| f['a'] == my || f['b'] == my }.sort_by { |f| -f['created'] }.each do |f|
          mine = f['a'] == my
          other = mine ? f['b'] : f['a']
          if f['status'] == 'friends' || (f['status'] == 'legacy' && mine)
            friends << other
          elsif f['status'] == 'pending' && mine
            outgoing << { id: f['b'], name: DB.dig(f['b'], 'name') || '?', created: f['created'] }
          elsif f['status'] == 'pending'
            incoming << { id: f['a'], name: DB.dig(f['a'], 'name') || '?', created: f['created'] }
          end
        end
        return json(res, 200, { friends: friends.uniq, incoming: incoming, outgoing: outgoing })
      end
      if path == '/api/friendships' && meth == 'POST'
        b = body_of(req)
        return json(res, 400, { error: 'body' }) unless b
        to = b['to'].to_s
        return json(res, 400, { error: 'to' }) if !ID_RE.match?(to) || to == my
        other = DB[to]
        return json(res, 404, { error: 'unknown' }) unless other
        rows = pair(my, to)
        return json(res, 200, { status: 'friends' }) if rows.any? { |f| f['status'] == 'friends' || (f['status'] == 'legacy' && f['a'] == my) }
        via_link = b['code'].is_a?(String) && b['code'] == invite_code(other['token'])
        they_asked = rows.any? { |f| f['status'] == 'pending' && f['a'] == to }
        if via_link || they_asked
          make_friends(my, to)
          persist_friends
          return json(res, 200, { status: 'friends' })
        end
        return json(res, 200, { status: 'pending' }) if rows.any? { |f| f['status'] == 'pending' && f['a'] == my }
        return json(res, 429, { error: 'too-many' }) if FRIENDS.count { |f| f['a'] == my && f['status'] == 'pending' } >= 30
        FRIENDS << { 'a' => my, 'b' => to, 'status' => 'pending', 'created' => now_ms }
        persist_friends
        return json(res, 200, { status: 'pending' })
      end
      if path == '/api/friendships/legacy' && meth == 'POST'
        b = body_of(req)
        return json(res, 400, { error: 'body' }) unless b && b['ids'].is_a?(Array)
        ids = b['ids'].select { |i| i.is_a?(String) && ID_RE.match?(i) && i != my && DB[i] }.uniq.first(60)
        ids.each do |i|
          FRIENDS << { 'a' => my, 'b' => i, 'status' => 'legacy', 'created' => now_ms } unless FRIENDS.any? { |f| f['a'] == my && f['b'] == i }
        end
        persist_friends
        return json(res, 200, { added: ids.length })
      end
      if (m = %r{\A/api/friendships/([a-z0-9]{8,40})\z}.match(path))
        other = m[1]
        if meth == 'PUT'
          b = body_of(req)
          return json(res, 400, { error: 'body' }) unless b && [true, false].include?(b['accept'])
          row = FRIENDS.find { |f| f['a'] == other && f['b'] == my && f['status'] == 'pending' }
          return json(res, 404, { error: 'unknown' }) unless row
          if b['accept']
            make_friends(other, my)
            persist_friends
            return json(res, 200, { status: 'friends' })
          end
          FRIENDS.delete(row)
          persist_friends
          return json(res, 200, { status: 'declined' })
        end
        if meth == 'DELETE'
          FRIENDS.reject! { |f| (f['a'] == my && f['b'] == other) || (f['a'] == other && f['b'] == my) }
          persist_friends
          return json(res, 200, { ok: true })
        end
      end
    end
    json(res, 404, { error: 'not found' })
  end

  # ---------- Poker gegen Freunde (wie im Worker)
  def friend_set(my)
    FRIENDS.each_with_object([]) do |f, out|
      out << (f['a'] == my ? f['b'] : f['a']) if f['status'] == 'friends' && (f['a'] == my || f['b'] == my)
      out << f['b'] if f['status'] == 'legacy' && f['a'] == my
    end
  end

  def seated_elsewhere(my, tid)
    POKER.values.any? { |t| t['id'] != tid && !t['closed'] && t['seats'].any? { |s| s['id'] == my && s['st'] == 'seated' } }
  end

  def poker_route(req, res)
    me = auth(req)
    return json(res, 403, { error: 'token' }) unless me
    my = me['id']
    path = req.path
    meth = req.request_method
    now = now_ms
    LOCK.synchronize do
      if path == '/api/poker' && meth == 'GET'
        list = POKER.values.reject { |t| t['closed'] }.select { |t| t['seats'].any? { |s| s['id'] == my && %w[invited seated].include?(s['st']) } }
        tables = list.sort_by { |t| -t['created'] }.first(12).map do |t|
          host = t['seats'].find { |s| s['id'] == t['host'] } || t['seats'][0]
          { id: t['id'], st: t['seats'].find { |s| s['id'] == my }['st'], buyIn: t['buyIn'], sb: t['sb'], bb: t['bb'], started: t['started'],
            hostName: host['name'], created: t['created'], seats: t['seats'].map { |s| { name: s['name'], st: s['st'] } } }
        end
        return json(res, 200, { tables: tables })
      end
      if path == '/api/poker' && meth == 'POST'
        b = body_of(req)
        return json(res, 400, { error: 'body' }) unless b && b['invite'].is_a?(Array)
        buy_in = b['buyIn']
        return json(res, 400, { error: 'buyin' }) unless buy_in.is_a?(Integer) && buy_in.between?(100, 1_000_000_000)
        ids = b['invite'].select { |i| i.is_a?(String) && ID_RE.match?(i) && i != my }.uniq
        return json(res, 400, { error: 'invite' }) if ids.empty? || ids.length > 5
        friends = friend_set(my)
        return json(res, 403, { error: 'not-friends' }) unless ids.all? { |i| friends.include?(i) }
        return json(res, 409, { error: 'seated' }) if seated_elsewhere(my, '')
        return json(res, 402, { error: 'chips' }) if me['chips'] < buy_in
        return json(res, 404, { error: 'unknown' }) unless ids.all? { |i| DB[i] }
        players = ([my] + ids).map { |i| { id: i, name: DB[i]['name'], color: (DB[i]['info'] || {})['color'] || '#b46bff' } }
        id = SecureRandom.hex(10)
        out = run_engine({ create: { id: id, buyIn: buy_in, players: players }, me: 0, now: now })
        POKER[id] = out['t']
        persist_poker
        return json(res, 200, { table: out['view'] })
      end
      if (m = %r{\A/api/poker/([a-z0-9]{8,40})\z}.match(path))
        t = POKER[m[1]]
        i = t ? t['seats'].index { |s| s['id'] == my } : nil
        return json(res, 404, { error: 'unknown' }) unless i
        if meth == 'GET'
          out = run_engine({ t: t, me: i, now: now })
          if out['changed']
            POKER[m[1]] = out['t']
            persist_poker
          end
          return json(res, 200, { table: out['view'] })
        end
        if meth == 'POST'
          b = body_of(req)
          return json(res, 400, { error: 'body' }) unless b && POKER_CMDS.include?(b['cmd'])
          if b['cmd'] == 'join'
            return json(res, 409, { error: 'seated' }) if seated_elsewhere(my, m[1])
            return json(res, 402, { error: 'chips' }) if me['chips'] < t['buyIn']
          end
          return json(res, 402, { error: 'chips' }) if b['cmd'] == 'rebuy' && me['chips'] < t['buyIn']
          out = run_engine({ t: t, me: i, cmd: b['cmd'], amount: b['amount'].is_a?(Integer) ? b['amount'] : 0, now: now })
          r = out['r'] || {}
          return json(res, 409, { error: r['error'], table: out['view'] }) unless r['ok']
          POKER[m[1]] = out['t']
          persist_poker
          return json(res, 200, { ok: true, cashout: r['cashout'] || 0, table: out['view'] })
        end
      end
    end
    json(res, 404, { error: 'not found' })
  end

  def gift_view(g)
    { id: g['id'], amount: g['amount'].to_i.clamp(0, 10_000_000), message: g['message'].to_s[0, 500], sender: g['sender'].to_s[0, 40], created: g['created'] }
  end

  def gifts_route(req, res)
    me = auth(req)
    return json(res, 403, { error: 'token' }) unless me
    if req.path == '/api/gifts' && req.request_method == 'GET'
      list = LOCK.synchronize { GIFTS.select { |g| g['pid'] == me['id'] && g['redeemed'].nil? }.sort_by { |g| g['created'].to_i }.first(20) }
      return json(res, 200, { gifts: list.map { |g| gift_view(g) } })
    end
    if (m = %r{\A/api/gifts/([A-Za-z0-9_-]{1,40})\z}.match(req.path)) && req.request_method == 'POST'
      LOCK.synchronize do
        g = GIFTS.find { |x| x['id'] == m[1] && x['pid'] == me['id'] && x['redeemed'].nil? }
        return json(res, 409, { error: 'redeemed' }) unless g
        g['redeemed'] = now_ms
        persist_gifts
        return json(res, 200, { ok: true, gift: gift_view(g) })
      end
    end
    json(res, 404, { error: 'not found' })
  end

  # Chips senden (nur Besitzer des Admin-Passworts) – wie im Worker.
  def admin_send(req, res)
    me = auth(req)
    return json(res, 403, { error: 'token' }) unless me
    row = admin_row
    return json(res, 403, { error: 'owner' }) unless row && row['owner'] == me['id']
    b = body_of(req) || {}
    given = b['password'].to_s
    if given.empty? || given.length > 200 || pbkdf2(given, row['salt']) != row['hash']
      sleep 0.8
      return json(res, 403, { error: 'password' })
    end
    id, to, amount = b['id'], b['to'], b['amount']
    return json(res, 400, { error: 'id' }) unless id.is_a?(String) && /\Ap-[a-z0-9]{16}\z/.match?(id)
    return json(res, 400, { error: 'to' }) unless to.is_a?(String) && ID_RE.match?(to) && to != me['id']
    return json(res, 400, { error: 'amount' }) unless amount.is_a?(Integer) && amount.between?(1, 10_000_000)
    msg = b['message'].is_a?(String) ? b['message'].gsub(/[\u0000-\u001f\u007f<>]/, ' ').gsub(/\s+/, ' ').strip[0, 300] : ''
    LOCK.synchronize do
      target = DB[to]
      return json(res, 404, { error: 'unknown' }) unless target
      old = GIFTS.find { |g| g['id'] == id }
      if old
        return json(res, 409, { error: 'exists' }) unless old['pid'] == to && old['amount'] == amount
      else
        GIFTS << { 'id' => id, 'pid' => to, 'amount' => amount, 'message' => msg, 'sender' => me['name'], 'created' => now_ms, 'redeemed' => nil }
        persist_gifts
      end
      return json(res, 200, { ok: true, id: id, to: { id: to, name: target['name'] }, amount: amount })
    end
  end

  def admin_sent(req, res)
    me = auth(req)
    return json(res, 403, { error: 'token' }) unless me
    row = admin_row
    return json(res, 403, { error: 'owner' }) unless row && row['owner'] == me['id']
    list = LOCK.synchronize do
      GIFTS.select { |g| g['id'].to_s.start_with?('p-') }.sort_by { |g| -g['created'].to_i }.first(15).map do |g|
        { id: g['id'], name: (DB[g['pid']] || {})['name'] || '?', amount: g['amount'], message: g['message'], created: g['created'], redeemed: g['redeemed'] }
      end
    end
    json(res, 200, { sent: list })
  end

  def do_DELETE(req, res)
    return friendships_route(req, res) if req.path.start_with?('/api/friendships/')
    json(res, 404, { error: 'not found' })
  end

  def do_OPTIONS(_req, res)
    cors(res)
    res.status = 204
  end

  def do_GET(req, res)
    path = req.path
    return duels_route(req, res) if path == '/api/duels'
    return friendships_route(req, res) if path == '/api/friendships'
    return poker_route(req, res) if path == '/api/poker' || path.start_with?('/api/poker/')
    return json(res, 200, { set: !admin_row.nil? }) if path == '/api/admin'
    return gifts_route(req, res) if path == '/api/gifts'
    return admin_sent(req, res) if path == '/api/admin/sent'
    if path == '/api/friends'
      ids = req.query['ids'].to_s.split(',').select { |i| ID_RE.match?(i) }.uniq.first(60)
      list = LOCK.synchronize { ids.map { |i| DB[i] }.compact.map { |p| public_row(p) } }
      return json(res, 200, { players: list })
    end
    if path == '/api/board'
      list = LOCK.synchronize { DB.values.map { |p| { id: p['id'], name: p['name'], chips: p['chips'], info: p['info'], updated: p['updated'] } } }
      list.sort_by! { |p| -p[:chips] }
      return json(res, 200, { players: list.first(200), now: (Time.now.to_f * 1000).to_i })
    end
    if (m = %r{\A/api/player/([a-z0-9]{8,40})\z}.match(path))
      p = DB[m[1]]
      return json(res, 404, { error: 'unknown' }) unless p
      return json(res, 403, { error: 'token' }) unless p['token'] == Digest::SHA256.hexdigest(req['X-Token'].to_s)
      return json(res, 200, { name: p['name'], save: p['save'] })
    end
    return json(res, 200, { ok: true }) if path == '/api/ping'
    json(res, 404, { error: 'not found' })
  end

  def do_POST(req, res)
    return duels_route(req, res) if req.path == '/api/duel'
    return friendships_route(req, res) if req.path.start_with?('/api/friendships')
    return poker_route(req, res) if req.path == '/api/poker' || req.path.start_with?('/api/poker/')
    return gifts_route(req, res) if req.path.start_with?('/api/gifts/')
    return admin_send(req, res) if req.path == '/api/admin/send'
    if req.path == '/api/admin'
      row = admin_row
      return json(res, 503, { error: 'not-set' }) unless row
      given = (body_of(req) || {})['password'].to_s
      return json(res, 200, { ok: true }) if !given.empty? && pbkdf2(given, row['salt']) == row['hash']
      sleep 0.8
      return json(res, 403, { error: 'password' })
    end
    if req.path == '/api/admin/setup'
      me = auth(req)
      return json(res, 403, { error: 'token' }) unless me
      given = (body_of(req) || {})['password'].to_s
      return json(res, 400, { error: 'too-short' }) unless given.length.between?(6, 200)
      LOCK.synchronize do
        return json(res, 409, { error: 'already-set' }) if admin_row
        salt = SecureRandom.hex(16)
        File.write(ADMIN_FILE, JSON.generate({ salt: salt, hash: pbkdf2(given, salt), owner: me['id'] }))
      end
      return json(res, 200, { ok: true })
    end
    json(res, 404, { error: 'not found' })
  end

  def do_PUT(req, res)
    return duels_route(req, res) if req.path.start_with?('/api/duel/')
    return friendships_route(req, res) if req.path.start_with?('/api/friendships/')
    m = %r{\A/api/player/([a-z0-9]{8,40})\z}.match(req.path)
    return json(res, 404, { error: 'not found' }) unless m
    id = m[1]
    body = JSON.parse(req.body || '{}') rescue {}
    name = body['name'].to_s.strip
    chips = body['chips']
    return json(res, 400, { error: 'name' }) unless name.length.between?(2, 16)
    return json(res, 400, { error: 'chips' }) unless chips.is_a?(Integer) && chips >= 0
    hash = Digest::SHA256.hexdigest(req['X-Token'].to_s)
    LOCK.synchronize do
      existing = DB[id]
      return json(res, 403, { error: 'token' }) if existing && existing['token'] != hash
      save_in = body['save'].is_a?(Hash) ? body['save'] : {}
      rev = save_in['rev'].is_a?(Integer) ? save_in['rev'] : nil
      old_rev = existing && existing['save'].is_a?(Hash) && existing['save']['rev'].is_a?(Integer) ? existing['save']['rev'] : nil
      if existing && rev && old_rev && rev <= old_rev
        return json(res, 200, { ok: true }) if rev == old_rev && save_in['saved'] == existing['save']['saved']
        return json(res, 412, { error: 'stale' })
      end
      now_ms = (Time.now.to_f * 1000).to_i
      born = save_in['created'].is_a?(Numeric) ? save_in['created'] : now_ms
      return json(res, 410, { error: 'gone' }) if !existing && born < now_ms - 6 * 3_600_000
      taken = DB.values.find { |p| p['id'] != id && p['name'].downcase == name.downcase }
      return json(res, 409, { error: 'name-taken' }) if taken
      now = (Time.now.to_f * 1000).to_i
      DB[id] = { 'id' => id, 'token' => hash, 'name' => name, 'chips' => chips, 'info' => body['info'] || {},
                 'save' => body['save'] || {}, 'created' => existing ? existing['created'] : now, 'updated' => now }
      persist
    end
    json(res, 200, { ok: true })
  end
end

server = WEBrick::HTTPServer.new(Port: PORT, BindAddress: '127.0.0.1', DocumentRoot: ROOT,
                                 AccessLog: [], Logger: WEBrick::Log.new($stderr, WEBrick::Log::WARN))
server.config[:MimeTypes]['webmanifest'] = 'application/manifest+json'
server.config[:MimeTypes]['js'] = 'text/javascript'
server.mount('/api', Api)
trap('INT') { server.shutdown }
trap('TERM') { server.shutdown }
$stderr.puts "Friends Casino läuft auf http://localhost:#{PORT}"
server.start
