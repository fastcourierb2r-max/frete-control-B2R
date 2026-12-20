class App {
  constructor() {
    this.currentUser = null;
    this.role = null;
    this.db = null;
    this.auth = null;
    this.chartGastos = null;
    this.chartMotoristas = null;
    this.todasViagens = [];
    this.todosVeiculos = [];
    this.todosUsuarios = [];
  }

  init() {
    firebase.initializeApp(firebaseConfig);
    this.auth = firebase.auth();
    this.db = firebase.firestore();

    document.getElementById('login-form').onsubmit = (e) => this.login(e);
    document.getElementById('cadastro-form').onsubmit = (e) => this.cadastrar(e);

    this.auth.onAuthStateChanged((user) => this.onAuthStateChanged(user));

    ['nv-distancia', 'nv-diesel-v', 'nv-arla', 'nv-alimentacao', 'nv-outras'].forEach((id) => {
      document.getElementById(id).oninput = () => this.calcularTotalModal();
    });

    document.getElementById('nv-data').valueAsDate = new Date();
  }

  /* ====================== AUTH ====================== */
  onAuthStateChanged(user) {
    this.currentUser = user;
    const authView = document.getElementById('auth-view');
    const dashMotorista = document.getElementById('dashboard-motorista');
    const dashAdmin = document.getElementById('dashboard-admin');
    const navUser = document.getElementById('nav-user');
    const navName = document.getElementById('nav-user-name');

    if (!user) {
      authView.classList.remove('hidden');
      dashMotorista.classList.add('hidden');
      dashAdmin.classList.add('hidden');
      navUser.classList.add('hidden');
      return;
    }

    authView.classList.add('hidden');
    navUser.classList.remove('hidden');

    this.db.collection('users').doc(user.uid).get().then((doc) => {
      if (doc.exists) {
        const data = doc.data();
        this.role = data.role || 'motorista';
        navName.textContent = data.nome || user.email;
      } else {
        this.role = 'motorista';
        navName.textContent = user.email;
      }

      if (this.role === 'admin') {
        dashMotorista.classList.add('hidden');
        dashAdmin.classList.remove('hidden');
        this.carregarAdmin();
      } else {
        dashAdmin.classList.add('hidden');
        dashMotorista.classList.remove('hidden');
        this.renderMotorista();
      }
    }).catch(() => {
      this.role = 'motorista';
      dashMotorista.classList.remove('hidden');
      dashAdmin.classList.add('hidden');
      this.renderMotorista();
    });
  }

  goHome() {
    if (this.role === 'admin') {
      this.carregarAdmin();
    } else {
      this.renderMotorista();
    }
  }

  login(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const senha = document.getElementById('login-senha').value;
    this.auth.signInWithEmailAndPassword(email, senha).catch((err) => {
      this.toast('Erro ao entrar: ' + err.message, 'error');
    });
  }

  cadastrar(e) {
    e.preventDefault();
    const nome = document.getElementById('cad-nome').value;
    const email = document.getElementById('cad-email').value;
    const senha = document.getElementById('cad-senha').value;
    const role = document.getElementById('cad-role').value;

    this.auth.createUserWithEmailAndPassword(email, senha)
      .then((cred) => cred.user.updateProfile({ displayName: nome }).then(() => cred.user))
      .then((user) => this.db.collection('users').doc(user.uid).set({
        nome, email, role, createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }))
      .then(() => {
        this.toast('Conta criada com sucesso! Faça login.', 'success');
        this.hideCadastro();
      })
      .catch((err) => this.toast('Erro ao criar conta: ' + err.message, 'error'));
  }

  showCadastro() {
    document.getElementById('cadastro-view').classList.remove('hidden');
  }
  hideCadastro() {
    document.getElementById('cadastro-view').classList.add('hidden');
    document.getElementById('cadastro-form').reset();
  }

  signOut() {
    this.auth.signOut();
  }

  /* ====================== TOAST ====================== */
  toast(msg, type = 'success') {
    const el = document.getElementById('toast');
    if (!el) {
      const t = document.createElement('div');
      t.id = 'toast';
      t.innerHTML = `<i class="fas fa-${type === 'error' ? 'exclamation-circle' : 'check-circle'}"></i><span>${msg}</span>`;
      document.body.appendChild(t);
      setTimeout(() => t.classList.add('show'), 10);
      setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 3000);
      return;
    }
    el.innerHTML = `<i class="fas fa-${type === 'error' ? 'exclamation-circle' : 'check-circle'}"></i><span>${msg}</span>`;
    el.className = `border-l-4 ${type === 'error' ? 'border-red-500' : 'border-neon-500'}`;
    el.classList.add('show');
    setTimeout(() => { el.classList.remove('show'); }, 3000);
  }

  /* ====================== MOTORISTA ====================== */
  async renderMotorista() {
    document.getElementById('motorista-nome').textContent = this.currentUser.displayName || this.currentUser.email;
    await this.loadResumoMotorista();
    await this.loadVeiculosSelect('nv-veiculo');
    await this.loadMinhasViagens();
  }

  async loadResumoMotorista() {
    const uid = this.currentUser.uid;
    const snap = await this.db.collection('viagens').where('motoristaId', '==', uid).get();
    let total = 0, dist = 0, gasto = 0, dieselL = 0;

    snap.forEach((doc) => {
      const v = doc.data();
      total++;
      dist += Number(v.distanciaKm || 0);
      gasto += Number(v.valorTotal || 0);
      dieselL += Number(v.dieselLitros || 0);
    });

    document.getElementById('m-card-total').textContent = total;
    document.getElementById('m-card-dist').textContent = dist.toFixed(1) + ' km';
    document.getElementById('m-card-gasto').textContent = this.formatMoney(gasto);

    const consumo = dieselL > 0 ? (dist / dieselL).toFixed(1) : 0;
    document.getElementById('m-card-consumo').textContent = consumo + ' km/L';
  }

  async loadMinhasViagens() {
    const uid = this.currentUser.uid;
    const snap = await this.db.collection('viagens').where('motoristaId', '==', uid).get();
    const tbody = document.getElementById('m-tabela-viagens');
    const empty = document.getElementById('m-empty');
    tbody.innerHTML = '';

    const viagens = [];
    snap.forEach((doc) => viagens.push({ id: doc.id, ...doc.data() }));
    viagens.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    if (viagens.length === 0) {
      empty.classList.remove('hidden');
      return;
    }
    empty.classList.add('hidden');

    viagens.forEach((v) => {
      const tr = document.createElement('tr');
      tr.className = 'animate-slide-in';
      tr.innerHTML = `
        <td class="p-4 text-gray-300">${this.formatDate(v.createdAt)}</td>
        <td class="p-4 text-gray-300">${v.placa || '-'} <span class="text-xs text-gray-500 ml-1">(${v.veiculoModelo || ''})</span></td>
        <td class="p-4 text-gray-300">${v.origem} → ${v.destino}</td>
        <td class="p-4 text-gray-300 text-right">${Number(v.distanciaKm || 0).toFixed(1)} km</td>
        <td class="p-4 text-gray-300 text-right">${Number(v.dieselLitros || 0).toFixed(1)} L</td>
        <td class="p-4 text-gray-300 text-right">${this.formatMoney(v.valorTotal || 0)}</td>
        <td class="p-4"><span class="badge badge-${v.status || 'pendente'}"><i class="fas fa-circle"></i> ${this.labelStatus(v.status)}</span></td>
      `;
      tbody.appendChild(tr);
    });
  }

  /* ====================== MODAL NOVA VIAGEM ====================== */
  async abrirModalNovaViagem() {
    document.getElementById('modal-nova-viagem').classList.remove('hidden');
    document.getElementById('form-nova-viagem').reset();
    document.getElementById('nv-data').valueAsDate = new Date();
    document.getElementById('nv-arla').value = 0;
    document.getElementById('nv-alimentacao').value = 0;
    document.getElementById('nv-outras').value = 0;
    await this.loadVeiculosSelect('nv-veiculo');
    this.calcularTotalModal();
  }

  fecharModal() {
    document.getElementById('modal-nova-viagem').classList.add('hidden');
  }

  async loadVeiculosSelect(selectId) {
    const select = document.getElementById(selectId);
    const atual = select.value;
    select.innerHTML = '<option value="">Selecione um veículo</option>';

    const snap = await this.db.collection('veiculos').where('ativo', '==', true).get();
    snap.forEach((doc) => {
      const v = doc.data();
      const opt = document.createElement('option');
      opt.value = doc.id;
      opt.textContent = `${v.placa} - ${v.modelo || 'Veículo'}`;
      select.appendChild(opt);
    });
    select.value = atual;
  }

  calcularTotalModal() {
    const dieselV = parseFloat(document.getElementById('nv-diesel-v').value) || 0;
    const arla = parseFloat(document.getElementById('nv-arla').value) || 0;
    const alim = parseFloat(document.getElementById('nv-alimentacao').value) || 0;
    const outras = parseFloat(document.getElementById('nv-outras').value) || 0;
    const total = dieselV + arla + alim + outras;
    document.getElementById('nv-total').textContent = this.formatMoney(total);

    const distancia = parseFloat(document.getElementById('nv-distancia').value) || 0;
    const dieselL = parseFloat(document.getElementById('nv-diesel-l').value) || 0;
    const consumo = dieselL > 0 ? (distancia / dieselL).toFixed(1) : 0;
    document.getElementById('nv-consumo').textContent = consumo + ' km/L';
  }

  async salvarViagem(e) {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const original = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Salvando...';
    btn.disabled = true;

    try {
      const veiculoId = document.getElementById('nv-veiculo').value;
      const data = document.getElementById('nv-data').value;
      const origem = document.getElementById('nv-origem').value;
      const destino = document.getElementById('nv-destino').value;
      const distancia = parseFloat(document.getElementById('nv-distancia').value) || 0;
      const dieselL = parseFloat(document.getElementById('nv-diesel-l').value) || 0;
      const dieselV = parseFloat(document.getElementById('nv-diesel-v').value) || 0;
      const arla = parseFloat(document.getElementById('nv-arla').value) || 0;
      const alim = parseFloat(document.getElementById('nv-alimentacao').value) || 0;
      const outras = parseFloat(document.getElementById('nv-outras').value) || 0;
      const obs = document.getElementById('nv-obs').value;

      if (!veiculoId || !data || !origem || !destino) {
        this.toast('Preencha veículo, data, origem e destino.', 'error');
        return;
      }

      let placa = '', modelo = '';
      if (veiculoId) {
        const doc = await this.db.collection('veiculos').doc(veiculoId).get();
        if (doc.exists) {
          placa = doc.data().placa || '';
          modelo = doc.data().modelo || '';
        }
      }

      const valorTotal = dieselV + arla + alim + outras;

      await this.db.collection('viagens').add({
        motoristaId: this.currentUser.uid,
        motoristaNome: this.currentUser.displayName || this.currentUser.email,
        veiculoId, veiculoModelo: modelo, placa,
        dataSaida: data, origem, destino,
        distanciaKm: distancia,
        dieselLitros: dieselL, dieselValor: dieselV,
        arla, alimentacao: alim, outrasDespesas: outras,
        valorTotal, status: 'pendente',
        observacoes: obs,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      this.fecharModal();
      this.loadMinhasViagens();
      this.loadResumoMotorista();
      this.toast('Viagem lançada com sucesso! Aguarde aprovação do admin.', 'success');
    } catch (err) {
      this.toast('Erro ao salvar viagem: ' + err.message, 'error');
    } finally {
      btn.innerHTML = original;
      btn.disabled = false;
    }
  }

  /* ====================== ADMIN ====================== */
  carregarAdmin() {
    this.loadUsuariosSelect();
    this.carregarResumoAdmin();
    this.carregarTabelaAdmin();
    this.carregarGraficos();
  }

  limparFiltros() {
    document.getElementById('filtro-motorista').value = '';
    document.getElementById('filtro-status').value = '';
    document.getElementById('filtro-inicio').value = '';
    document.getElementById('filtro-fim').value = '';
    this.carregarAdmin();
  }

  async loadUsuariosSelect() {
    const snap = await this.db.collection('users').where('role', '==', 'motorista').get();
    const select = document.getElementById('filtro-motorista');
    const atual = select.value;
    select.innerHTML = '<option value="">Todos</option>';
    this.todosUsuarios = [];
    snap.forEach((doc) => {
      const u = doc.data();
      this.todosUsuarios.push({ id: doc.id, ...u });
      const opt = document.createElement('option');
      opt.value = doc.id;
      opt.textContent = u.nome || u.email;
      select.appendChild(opt);
    });
    select.value = atual;

    const cv = document.getElementById('cv-motorista');
    const atualCv = cv.value;
    cv.innerHTML = '<option value="">Motorista responsável (opcional)</option>';
    this.todosUsuarios.forEach((u) => {
      const opt = document.createElement('option');
      opt.value = u.id;
      opt.textContent = u.nome || u.email;
      cv.appendChild(opt);
    });
    cv.value = atualCv;
  }

  async carregarResumoAdmin() {
    const snap = await this.db.collection('viagens').get();
    let total = 0, gasto = 0, dieselL = 0, arla = 0;
    snap.forEach((doc) => {
      const v = doc.data();
      total++;
      gasto += Number(v.valorTotal || 0);
      dieselL += Number(v.dieselLitros || 0);
      arla += Number(v.arla || 0);
    });
    document.getElementById('a-card-viagens').textContent = total;
    document.getElementById('a-card-gasto').textContent = this.formatMoney(gasto);
    document.getElementById('a-card-diesel').textContent = dieselL.toFixed(1);
    document.getElementById('a-card-arla').textContent = this.formatMoney(arla);
  }

  async carregarTabelaAdmin() {
    const filtroMotorista = document.getElementById('filtro-motorista').value;
    const filtroStatus = document.getElementById('filtro-status').value;
    const inicio = document.getElementById('filtro-inicio').value;
    const fim = document.getElementById('filtro-fim').value;

    const snap = await this.db.collection('viagens').get();
    let viagens = [];
    snap.forEach((doc) => viagens.push({ id: doc.id, ...doc.data() }));

    viagens = viagens.filter((v) => {
      if (filtroMotorista && v.motoristaId !== filtroMotorista) return false;
      if (filtroStatus && v.status !== filtroStatus) return false;
      if (inicio || fim) {
        const d = v.dataSaida || '';
        if (inicio && d < inicio) return false;
        if (fim && d > fim) return false;
      }
      return true;
    });

    viagens.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    this.todasViagens = viagens;

    const tbody = document.getElementById('a-tabela-viagens');
    tbody.innerHTML = '';

    if (viagens.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" class="p-8 text-center text-gray-500">Nenhuma viagem encontrada.</td></tr>`;
      return;
    }

    const nomes = {};
    this.todosUsuarios.forEach((u) => { nomes[u.id] = u.nome || u.email; });

    viagens.forEach((v) => {
      const tr = document.createElement('tr');
      tr.className = 'animate-slide-in';
      const statusClass = 'badge-' + (v.status || 'pendente');
      tr.innerHTML = `
        <td class="p-4 text-gray-300">${nomes[v.motoristaId] || v.motoristaNome || '-'}</td>
        <td class="p-4 text-gray-300">${v.placa || '-'} <span class="text-xs text-gray-500 block">(${v.veiculoModelo || ''})</span></td>
        <td class="p-4 text-gray-300">${v.origem} → ${v.destino}</td>
        <td class="p-4 text-gray-300 text-right">${Number(v.distanciaKm || 0).toFixed(1)} km</td>
        <td class="p-4 text-gray-300 text-right">${Number(v.dieselLitros || 0).toFixed(1)} L</td>
        <td class="p-4 text-gray-300 text-right">${this.formatMoney(v.arla || 0)}</td>
        <td class="p-4 text-gray-300 text-right font-bold">${this.formatMoney(v.valorTotal || 0)}</td>
        <td class="p-4"><span class="badge ${statusClass}">${this.labelStatus(v.status)}</span></td>
        <td class="p-4">
          <div class="flex gap-2">
            <button onclick="app.mudarStatus('${v.id}', 'aprovada')" class="text-xs text-emerald-400 hover:text-emerald-300 underline">Aprovar</button>
            <button onclick="app.mudarStatus('${v.id}', 'rejeitada')" class="text-xs text-red-400 hover:text-red-300 underline">Rejeitar</button>
            <button onclick="app.mudarStatus('${v.id}', 'paga')" class="text-xs text-indigo-400 hover:text-indigo-300 underline">Pagar</button>
            <button onclick="app.mudarStatus('${v.id}', 'pendente')" class="text-xs text-gray-500 hover:text-gray-300 underline">Pendente</button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  async mudarStatus(id, status) {
    await this.db.collection('viagens').doc(id).update({ status });
    this.carregarTabelaAdmin();
    this.carregarResumoAdmin();
    this.carregarGraficos();
    this.toast('Status atualizado para ' + this.labelStatus(status), 'success');
  }

  /* ====================== CADASTROS ADMIN ====================== */
  async cadastrarVeiculo(e) {
    e.preventDefault();
    const placa = document.getElementById('cv-placa').value.trim();
    const modelo = document.getElementById('cv-modelo').value.trim();
    const motoristaId = document.getElementById('cv-motorista').value || null;
    if (!placa || !modelo) { this.toast('Preencha placa e modelo.', 'error'); return; }

    await this.db.collection('veiculos').add({
      placa, modelo, motoristaId, ativo: true,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    e.target.reset();
    document.getElementById('cv-motorista').value = '';
    await this.loadVeiculosSelect('nv-veiculo');
    this.carregarAdmin();
    this.toast('Veículo cadastrado!', 'success');
  }

  async cadastrarMotorista(e) {
    e.preventDefault();
    const nome = document.getElementById('cm-nome').value.trim();
    const email = document.getElementById('cm-email').value.trim();
    const cnh = document.getElementById('cm-cnh').value.trim();
    if (!nome || !email || !cnh) { this.toast('Preencha todos os campos.', 'error'); return; }

    try {
      const cred = await this.auth.createUserWithEmailAndPassword(email, 'Carreta@2024');
      await cred.user.updateProfile({ displayName: nome });
      await this.db.collection('users').doc(cred.user.uid).set({
        nome, email, cnh, role: 'motorista', criadoPorAdmin: true,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      e.target.reset();
      this.carregarAdmin();
      this.toast('Motorista cadastrado! Senha inicial: Carreta@2024', 'success');
    } catch (err) {
      this.toast('Erro ao criar motorista: ' + err.message, 'error');
    }
  }

  /* ====================== GRÁFICOS ====================== */
  carregarGraficos() {
    const viagens = this.todasViagens;

    const porMes = {};
    viagens.forEach((v) => {
      const d = v.dataSaida || '';
      const mes = d.substring(0, 7);
      if (!mes) return;
      porMes[mes] = (porMes[mes] || 0) + Number(v.valorTotal || 0);
    });
    const labelsMes = Object.keys(porMes).sort();
    const dataMes = labelsMes.map((m) => porMes[m]);

    const ctx1 = document.getElementById('graficoGastos').getContext('2d');
    if (this.chartGastos) this.chartGastos.destroy();
    this.chartGastos = new Chart(ctx1, {
      type: 'bar',
      data: {
        labels: labelsMes,
        datasets: [{
          label: 'Gasto (R$)',
          data: dataMes,
          backgroundColor: '#06b6d4',
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
          x: { grid: { display: false }, ticks: { color: '#94a3b8' } }
        }
      }
    });

    const porMotorista = {};
    viagens.forEach((v) => {
      const nome = v.motoristaNome || v.motoristaId || 'Desconhecido';
      porMotorista[nome] = (porMotorista[nome] || 0) + Number(v.valorTotal || 0);
    });
    const labelsMot = Object.keys(porMotorista);
    const dataMot = labelsMot.map((n) => porMotorista[n]);

    const ctx2 = document.getElementById('graficoMotoristas').getContext('2d');
    if (this.chartMotoristas) this.chartMotoristas.destroy();
    this.chartMotoristas = new Chart(ctx2, {
      type: 'doughnut',
      data: {
        labels: labelsMot,
        datasets: [{
          data: dataMot,
          backgroundColor: ['#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: '#94a3b8', font: { size: 11 }, padding: 20 } }
        },
        cutout: '70%'
      }
    });
  }

  /* ====================== EXPORTAR CSV ====================== */
  exportarCSV() {
    if (this.todasViagens.length === 0) {
      this.toast('Nenhum dado para exportar.', 'error');
      return;
    }
    const headers = ['Motorista','Veículo','Placa','Origem','Destino','Data','Distância (km)','Diesel (L)','Valor Diesel (R$)','Arla (R$)','Alimentação (R$)','Outras (R$)','Total (R$)','Status'];
    const rows = this.todasViagens.map((v) => [
      v.motoristaNome || '-', v.veiculoModelo || '-', v.placa || '-', v.origem, v.destino,
      v.dataSaida || '-', v.distanciaKm || 0, v.dieselLitros || 0, v.dieselValor || 0,
      v.arla || 0, v.alimentacao || 0, v.outrasDespesas || 0, v.valorTotal || 0, this.labelStatus(v.status)
    ]);
    const csv = [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `b2r-viagens-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    this.toast('CSV exportado com sucesso!', 'success');
  }

  /* ====================== UTIL ====================== */
  formatMoney(v) {
    return Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  formatDate(ts) {
    if (!ts) return '-';
    try {
      if (ts.toDate) return ts.toDate().toLocaleDateString('pt-BR');
      return new Date(ts).toLocaleDateString('pt-BR');
    } catch (e) { return '-'; }
  }

  labelStatus(status) {
    const map = { pendente: 'Pendente', aprovada: 'Aprovada', rejeitada: 'Rejeitada', paga: 'Paga' };
    return map[status] || 'Pendente';
  }
}

const app = new App();
app.init();
