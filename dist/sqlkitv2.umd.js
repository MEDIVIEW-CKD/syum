/* dist/sqlkitv2.umd.js */
(function (root, factory) {
  var lib = factory();
  if (typeof define === "function" && define.amd) define([], function(){ return lib; });
  else if (typeof module === "object" && module.exports) module.exports = lib;
  else root.SQLKitV2 = lib; // 브라우저 전역
}(this, function () {
  "use strict";

  const _norm = (t) => String(t||"").toLowerCase();
  const isText = (t) => ["text","character varying","character","varchar"].includes(_norm(t));
  const isNum  = (t) => ["smallint","integer","bigint","decimal","numeric","real","double precision"].includes(_norm(t));
  const isBool = (t) => ["boolean"].includes(_norm(t));
  const isDate = (t) => ["date","timestamp without time zone","timestamp with time zone","time without time zone","time with time zone"].includes(_norm(t));

  const esc = (v) => String(v ?? "").trim().replaceAll("'", "''").replaceAll("%","").replaceAll("_","");

  const lib = {
    // 스키마.테이블 FQN
    fqn(schema, table){ return `${schema || "public"}."${table}"`; },

    // (A) 전역 검색
    searchClause(columns, searchText){
      const q = String(searchText || "").trim();
      if(!q) return "TRUE";
      const cols = (columns || []).filter(r => isText(r.data_type))
                                  .map(r => `"${r.column_name}"`);
      const safe = esc(q);
      return cols.length ? "(" + cols.map(c => `${c} ILIKE '%${safe}%'`).join(" OR ") + ")" : "TRUE";
    },

    // (B) 컬럼 필터
    filterClause(columns, filters){
      const info = Object.fromEntries((columns || []).map(r => [r.column_name, r.data_type]));

      const toClause = (f) => {
        const typ = info[f.column];
        if(!typ) return "TRUE";
        const col = `"${f.column}"`;
        const op  = String(f.operator || "").trim();
        const v   = esc(f.value);

        if(isText(typ)){
          switch(op){
            case "contains":   return `${col} ILIKE '%${v}%'`;
            case "startsWith": return `${col} ILIKE '${v}%'`;
            case "endsWith":   return `${col} ILIKE '%${v}'`;
            case "isExactly":  return `${col} = '${v}'`;
            case "empty":      return `(${col} IS NULL OR ${col} = '')`;
            case "notEmpty":   return `(${col} IS NOT NULL AND ${col} <> '')`;
            default:           return "TRUE";
          }
        }
        if(isNum(typ)){
          const n = Number(v);
          switch(op){
            case "=":  return `${col} = ${isNaN(n)?0:n}`;
            case ">":  return `${col} > ${isNaN(n)?0:n}`;
            case ">=": return `${col} >= ${isNaN(n)?0:n}`;
            case "<":  return `${col} < ${isNaN(n)?0:n}`;
            case "<=": return `${col} <= ${isNaN(n)?0:n}`;
            default:   return "TRUE";
          }
        }
        if(isBool(typ)){
          const b = (String(v).toLowerCase()==="true") ? "TRUE" : (String(v).toLowerCase()==="false" ? "FALSE" : null);
          if(b===null) return "TRUE";
          return op === "=" ? `${col} = ${b}` : "TRUE";
        }
        if(isDate(typ)){
          switch(op){
            case "=":  return `${col} = '${v}'::timestamp`;
            case ">":  return `${col} > '${v}'::timestamp`;
            case ">=": return `${col} >= '${v}'::timestamp`;
            case "<":  return `${col} < '${v}'::timestamp`;
            case "<=": return `${col} <= '${v}'::timestamp`;
            default:   return "TRUE";
          }
        }
        return "TRUE";
      };

      const clauses = (filters || []).map(toClause).filter(Boolean);
      return clauses.length ? clauses.join(" AND ") : "TRUE";
    },

    // (C) 정렬
    orderBy(columns, sortOrder){
      const s   = Array.isArray(sortOrder) ? sortOrder[0] : sortOrder;
      const col = s?.column;
      const dir = (s?.order === "desc" ? "DESC" : "ASC");
      const cols = (columns || []).map(r => r.column_name);
      const primary = cols.includes(col) ? `"${col}"` : (cols[0] ? `"${cols[0]}"` : "ctid");
      return `${primary} ${dir}, ctid ${dir}`;
    },

    // (D) 페이징
    limit(pageSize){  return Number(pageSize) || 50; },
    offset(pageNo, pageSize){ return ((Number(pageNo) || 1) - 1) * (Number(pageSize) || 50); },
  };

  return lib;
}));
