const fs = require('fs');
let content = fs.readFileSync('src/components/settings/RolesManagementTab.tsx', 'utf8');

const target1 = `                              <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 text-xs">
                                <span className="text-[10px] text-slate-400 px-1 font-bold">النطاق:</span>
                                <button
                                  type="button"
                                  onClick={() => handleScopeChange(mod.id, 'all')}
                                  className={\`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer \${
                                    modPerm.dataScope === 'all' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                                  }\`}
                                  title="الوصول لكافة بيانات المنشأة"
                                >
                                  كافة المنشأة
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleScopeChange(mod.id, 'department')}
                                  className={\`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer \${
                                    modPerm.dataScope === 'department' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                                  }\`}
                                  title="الوصول لبيانات القسم التابع فقط"
                                >
                                  القسم فقط
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleScopeChange(mod.id, 'own')}
                                  className={\`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer \${
                                    modPerm.dataScope === 'own' ? 'bg-slate-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                                  }\`}
                                  title="الوصول للبيانات والتكليفات الشخصية فقط"
                                >
                                  شخصي فقط
                                </button>
                              </div>`;

const replacement1 = `                              <div className="flex flex-wrap items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 text-xs">
                                <span className="text-[10px] text-slate-400 px-1 font-bold">نطاق الرؤية:</span>
                                <button
                                  type="button"
                                  onClick={() => handleScopeChange(mod.id, 'all')}
                                  className={\`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer \${
                                    modPerm.dataScope === 'all' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                                  }\`}
                                >شامل (المنشأة)</button>
                                <button
                                  type="button"
                                  onClick={() => handleScopeChange(mod.id, 'branch')}
                                  className={\`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer \${
                                    modPerm.dataScope === 'branch' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                                  }\`}
                                >الفرع</button>
                                <button
                                  type="button"
                                  onClick={() => handleScopeChange(mod.id, 'department')}
                                  className={\`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer \${
                                    modPerm.dataScope === 'department' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                                  }\`}
                                >الإدارة التابع لها</button>
                                <button
                                  type="button"
                                  onClick={() => handleScopeChange(mod.id, 'section')}
                                  className={\`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer \${
                                    modPerm.dataScope === 'section' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                                  }\`}
                                >القسم/الشعبة</button>
                                <button
                                  type="button"
                                  onClick={() => handleScopeChange(mod.id, 'own')}
                                  className={\`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer \${
                                    modPerm.dataScope === 'own' ? 'bg-slate-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                                  }\`}
                                >بياناته الشخصية</button>
                              </div>`;

content = content.replace(target1, replacement1);

// Add the Field-Level Security Section
const target2 = `                              {/* Section 2: Advanced Granular Capabilities */}`;
const replacement2 = `                              {/* Section 1.5: Field-Level Security (FLS) */}
                              <div className="pt-2 border-t border-slate-100">
                                <div className="text-[11px] font-bold text-slate-500 mb-2 flex items-center gap-1">
                                  <Layers className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>أمن مستوى الحقول (Field-Level Security):</span>
                                </div>
                                <div className="text-[10px] text-slate-400 mb-2 font-medium">يتيح لك التحكم الكامل بإخفاء أو قراءة أو تعديل كل حقل داخل الشاشة (سيتم تطبيقها على الشاشات الرئيسية تباعاً).</div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                  {['title', 'priority', 'status', 'budget', 'assignee', 'confidential_notes'].map(field => (
                                    <div key={field} className="flex items-center justify-between p-1.5 rounded-lg border border-slate-100 bg-slate-50 text-[10px]">
                                      <span className="font-bold text-slate-700 truncate w-1/2">{field}</span>
                                      <select 
                                        className="bg-white border border-slate-200 rounded p-1 text-slate-600 outline-none w-1/2"
                                        value={modPerm.fields?.[field] || 'write'}
                                        onChange={(e) => {
                                          const val = e.target.value as 'hidden'|'read_only'|'write';
                                          setPermissions(prev => ({
                                            ...prev,
                                            [mod.id]: {
                                              ...prev[mod.id],
                                              fields: {
                                                ...(prev[mod.id]?.fields || {}),
                                                [field]: val
                                              }
                                            }
                                          }));
                                        }}
                                      >
                                        <option value="write">✏️ تعديل وإدخال</option>
                                        <option value="read_only">👁️ قراءة فقط</option>
                                        <option value="hidden">🚫 إخفاء تماماً</option>
                                      </select>
                                    </div>
                                  ))}
                                </div>
                              </div>
                              
                              {/* Section 2: Advanced Granular Capabilities */}`;

content = content.replace(target2, replacement2);

fs.writeFileSync('src/components/settings/RolesManagementTab.tsx', content);
